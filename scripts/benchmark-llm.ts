/**
 * Run the real extraction + self-repair loop against an OpenAI-compatible endpoint (default: local
 * Ollama) on sample SOPs and print issues before/after, quality score, bpmnlint result and time.
 * Usage: npm run benchmark:llm -- [model] [baseUrl]
 * Through the Flowles backend: npm run benchmark:llm -- <model> http://127.0.0.1:8080/api
 * (the bearer token is read from FLOWLESS_API_TOKEN in the environment or .env).
 */
import { extractWithSelfRepair, LlmCall } from '../lib/ai/repair';
import { PROCESS_JSON_SCHEMA } from '../lib/ai/schema';
import { prepareProcess } from '../lib/bpmn/executable';
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';
import { lintBpmnXml } from '../lib/bpmn/lint';
import { analyzeProcess } from '../lib/validation/quality';
import { LLM_SOPS } from '../tests/fixtures/llmSops';
import { readFileSync } from 'fs';

const model = process.argv[2] || 'qwen2.5:3b';
const base = (process.argv[3] || 'http://127.0.0.1:11434/v1').replace(/\/$/, '');

function tokenFromEnv(): string {
  if (process.env.FLOWLESS_API_TOKEN) return process.env.FLOWLESS_API_TOKEN;
  try {
    const line = readFileSync('.env', 'utf8').split('\n').find((l) => l.startsWith('FLOWLESS_API_TOKEN='));
    return line ? line.slice('FLOWLESS_API_TOKEN='.length).trim() : '';
  } catch {
    return '';
  }
}
const token = base.includes(':11434') ? '' : tokenFromEnv();

let calls = 0;
const llm: LlmCall = async (messages) => {
  calls++;
  try {
    return await callOnce(messages);
  } catch (err) {
    console.log(`  LLM call failed: ${(err as Error).message}`);
    return null;
  }
};

async function callOnce(messages: Parameters<LlmCall>[0]): Promise<string | null> {
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      model,
      stream: false,
      temperature: 0.2,
      messages,
      response_format: { type: 'json_schema', json_schema: { name: 'process', schema: PROCESS_JSON_SCHEMA } },
    }),
    signal: AbortSignal.timeout(600000),
  });
  if (!res.ok) {
    console.log(`  LLM HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return null;
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? null;
}

async function main() {
  console.log(`model=${model} base=${base}`);
  for (const sop of LLM_SOPS) {
    calls = 0;
    const t0 = Date.now();
    const r = await extractWithSelfRepair(sop.text, llm, { maxRepairs: 2 });
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    if (!r.process) {
      console.log(`\n${sop.name}: NO USABLE PROCESS after ${calls} calls, ${secs}s`);
      for (const round of r.rounds) console.log(`  round ${round.round}: ${round.parseError}`);
      continue;
    }
    const prepared = prepareProcess(r.process);
    const quality = analyzeProcess(prepared);
    const lint = await lintBpmnXml(generateBpmnXml(prepared, { isSwimlane: true }));
    console.log(
      `\n${sop.name}: ${calls} calls, ${secs}s | AI issues ${r.issuesBefore} -> ${r.issuesAfter} | ` +
        `score ${r.scoreBefore} -> ${r.scoreAfter} (final, normalized: ${quality.score}) | ` +
        `bpmnlint errors=${lint.errors} warnings=${lint.warnings} | elements=${prepared.elements.length}`
    );
    for (const round of r.rounds) {
      console.log(
        `  round ${round.round} ${round.kind}${round.parseError ? ` parseError="${round.parseError}"` : ''} ` +
          `accepted=${round.accepted} score=${round.score} issues=[${round.issues.map((i) => i.rule).join(', ')}]`
      );
    }
    console.log(`  SOP coverage: ${quality.coverage?.covered}/${quality.coverage?.steps} sentences (${quality.coverage?.percent}%)`);
    for (const q of prepared.clarifications || []) console.log(`  question: ${q.question} [${(q.options || []).join(' | ')}]`);
    for (const i of quality.issues.filter((x) => x.rule === 'sop-sentence-not-modeled' || x.rule === 'element-not-in-sop')) {
      console.log(`  ${i.rule}: ${i.message}`);
    }
    console.log('  tasks:', prepared.elements.filter((e) => e.type.endsWith('Task')).map((e) => `${e.name} (${e.actor})`).join(' | '));
  }
}

main();
