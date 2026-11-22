/**
 * Before/after benchmark on the 10 benchmark SOPs, with the same LLM for both pipelines:
 * - before: the Flowles pipeline at commit 83b44f9 (old prompt, old parser, old XML generator),
 * - after: the current pipeline (prompt with bpmn.id rules + JSON schema, self-repair loop,
 *   normalization and executable enrichment).
 * Both are scored the same way: bpmnlint + engine-readiness checks on the XML, the bpmn.id quality
 * score, SOP coverage, and semantic accuracy against a small hand-written ground truth.
 *
 * Usage: npm run benchmark:report -- [model] [baseUrl] [--only=sopA,sopB | --failed]
 *   --only=...  run just these SOPs and merge them into the existing results
 *   --failed    re-run the SOPs that had no usable result last time (e.g. after an API quota ran out)
 * Writes docs/benchmark/results.json and docs/benchmark/README.md.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { extractWithSelfRepair, LlmCall, LlmMessage } from '../lib/ai/repair';
import { PROCESS_JSON_SCHEMA } from '../lib/ai/schema';
import { prepareProcess } from '../lib/bpmn/executable';
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';
import { lintBpmnXml } from '../lib/bpmn/lint';
import { analyzeProcess } from '../lib/validation/quality';
import type { SOPProcessExtraction } from '../lib/types/process';
import { BENCHMARK_SOPS, BenchmarkSop } from '../tests/fixtures/benchmarkSops';
import { buildExtractionPromptV1 } from './baseline/promptV1';
import { parseLlmProcessJsonV1 } from './baseline/llmOutputV1';
import { generateBpmnXml as generateBpmnXmlV1 } from './baseline/xmlGeneratorV1';

const positional = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const model = positional[0] || 'models/gemini-3.5-flash';
const base = (positional[1] || 'http://127.0.0.1:8080/api').replace(/\/$/, '');
const onlyFlag = flags.find((f) => f.startsWith('--only='));
const rerunFailed = flags.includes('--failed');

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

function makeLlm(useSchema: boolean): LlmCall & { calls: number; lastError: string } {
  const fn = (async (messages: LlmMessage[]) => {
    fn.calls++;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({
            model,
            stream: false,
            temperature: 0.2,
            messages,
            ...(useSchema
              ? { response_format: { type: 'json_schema', json_schema: { name: 'process', schema: PROCESS_JSON_SCHEMA } } }
              : {}),
          }),
          signal: AbortSignal.timeout(300000),
        });
        const text = await res.text();
        if (/per day|RESOURCE_EXHAUSTED|exceeded your current quota/i.test(text)) {
          fn.lastError = 'kuota API harian habis';
          return null;
        }
        if (res.status === 429 || res.status === 503 || /"code":\s*(429|503)/.test(text)) {
          fn.lastError = 'model sibuk (429/503)';
          await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
          continue;
        }
        let data: any = null;
        try {
          data = JSON.parse(text);
        } catch {
          fn.lastError = 'jawaban backend bukan JSON';
          return null;
        }
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content !== 'string') fn.lastError = `HTTP ${res.status}: ${text.slice(0, 120)}`;
        return typeof content === 'string' ? content : null;
      } catch (err) {
        fn.lastError = String(err).slice(0, 120);
        return null;
      }
    }
    return null;
  }) as LlmCall & { calls: number; lastError: string };
  fn.calls = 0;
  fn.lastError = '';
  return fn;
}

interface Score {
  usable: boolean;
  /** Why there is no usable result (API quota, unparseable answer, ...). */
  error?: string;
  lintErrors: number;
  lintWarnings: number;
  qualityScore: number;
  coverage: number;
  actorRecall: number;
  decisionScore: number;
  parallelOk: boolean | null;
  timerOk: boolean | null;
  accuracy: number;
  elements: number;
}

const EMPTY: Score = {
  usable: false,
  lintErrors: 0,
  lintWarnings: 0,
  qualityScore: 0,
  coverage: 0,
  actorRecall: 0,
  decisionScore: 0,
  parallelOk: null,
  timerOk: null,
  accuracy: 0,
  elements: 0,
};

async function score(p: SOPProcessExtraction, xml: string, sop: BenchmarkSop): Promise<Score> {
  const lint = await lintBpmnXml(xml);
  const quality = analyzeProcess({ ...p, sopNarrative: sop.text });
  const actors = Array.from(
    new Set(p.elements.filter((e) => e.type.endsWith('Task')).map((e) => (e.actor || '').toLowerCase()))
  ).filter(Boolean);
  const hasActor = (a: string) => actors.some((x) => x.includes(a.toLowerCase()) || a.toLowerCase().includes(x));
  const actorRecall = sop.expected.actors.filter(hasActor).length / sop.expected.actors.length;
  const forks = (type: string) =>
    p.elements.filter((e) => e.type === type && p.flows.filter((f) => f.sourceRef === e.id).length > 1).length;
  const decisionScore = Math.min(forks('exclusiveGateway'), sop.expected.decisions) / sop.expected.decisions;
  const parallelOk = sop.expected.parallel ? forks('parallelGateway') > 0 : null;
  const timerOk = sop.expected.timer
    ? p.elements.some((e) => e.type === 'boundaryTimerEvent' || e.type === 'intermediateTimerEvent')
    : null;
  const parts = [actorRecall, decisionScore, ...[parallelOk, timerOk].filter((x) => x !== null).map((x) => (x ? 1 : 0))];
  return {
    usable: true,
    lintErrors: lint.errors,
    lintWarnings: lint.warnings,
    qualityScore: quality.score,
    coverage: quality.coverage?.percent ?? 0,
    actorRecall,
    decisionScore,
    parallelOk,
    timerOk,
    accuracy: parts.reduce((a, b) => a + b, 0) / parts.length,
    elements: p.elements.length,
  };
}

interface Row {
  sop: string;
  kind: string;
  before: Score & { seconds: number };
  after: Score & {
    seconds: number;
    llmCalls: number;
    aiIssuesFirst: number | null;
    aiIssuesFinal: number | null;
    repairRounds: number;
    questions: string[];
  };
}

async function runBefore(sop: BenchmarkSop) {
  const llm = makeLlm(false);
  const t0 = Date.now();
  const raw = await llm([{ role: 'user', content: buildExtractionPromptV1(sop.text) }]);
  const parsed = parseLlmProcessJsonV1(raw);
  const seconds = (Date.now() - t0) / 1000;
  if (!parsed) return { ...EMPTY, seconds, error: raw === null ? llm.lastError || 'tidak ada jawaban' : 'jawaban LLM ditolak parser lama' };
  return { ...(await score(parsed, generateBpmnXmlV1(parsed, { isSwimlane: true }), sop)), seconds };
}

async function runAfter(sop: BenchmarkSop) {
  const llm = makeLlm(true);
  const t0 = Date.now();
  const r = await extractWithSelfRepair(sop.text, llm, { maxRepairs: 2 });
  const seconds = (Date.now() - t0) / 1000;
  const meta = {
    llmCalls: llm.calls,
    aiIssuesFirst: r.issuesBefore,
    aiIssuesFinal: r.issuesAfter,
    repairRounds: r.rounds.filter((x) => x.kind === 'repair').length,
    questions: (r.process?.clarifications || []).map((q) => q.question),
  };
  if (!r.process) {
    const error = llm.lastError || r.rounds.map((x) => x.parseError).filter(Boolean).pop() || 'tidak ada jawaban';
    return { ...EMPTY, seconds, ...meta, error };
  }
  const prepared = prepareProcess({ ...r.process, sopNarrative: sop.text });
  return { ...(await score(prepared, generateBpmnXml(prepared, { isSwimlane: true }), sop)), seconds, ...meta };
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const r1 = (x: number) => (Math.round(x * 10) / 10).toString();

async function main() {
  console.log(`model=${model} base=${base}`);
  // Earlier results to merge into (same model only), so a quota break does not lose finished SOPs.
  let previous: Row[] = [];
  try {
    const old = JSON.parse(readFileSync('docs/benchmark/results.json', 'utf8'));
    if (old.summary?.model === model) previous = old.rows;
  } catch {
    // no earlier results
  }
  const wanted = new Set(
    onlyFlag
      ? onlyFlag.slice('--only='.length).split(',')
      : rerunFailed
        ? previous.filter((r) => !r.before.usable || !r.after.usable).map((r) => r.sop)
        : BENCHMARK_SOPS.map((s) => s.name)
  );
  const rows: Row[] = BENCHMARK_SOPS.map((s) => previous.find((r) => r.sop === s.name)).filter(Boolean) as Row[];
  // Check the quota before touching anything, so a run with no quota does not overwrite results.
  if (wanted.size > 0 && !(wanted.size === 1 && wanted.has(''))) {
    const probe = makeLlm(false);
    const pong = await probe([{ role: 'user', content: 'Balas: ok' }]);
    if (pong === null && /kuota/.test(probe.lastError)) {
      console.log(`\nKuota API harian ${model} masih habis. Tidak ada yang dijalankan dan hasil lama tidak diubah.`);
      console.log('Coba lagi setelah kuota pulih (Gemini free tier: reset harian), atau aktifkan paid tier.');
      return;
    }
  }

  let quotaHit = false;
  for (const sop of BENCHMARK_SOPS) {
    if (!wanted.has(sop.name) || quotaHit) continue;
    const before = await runBefore(sop);
    const after = await runAfter(sop);
    const at = rows.findIndex((r) => r.sop === sop.name);
    const old = at >= 0 ? rows[at] : null;
    // Never replace a usable result with a failed one: keep each side's earlier result if it was usable.
    const row = {
      sop: sop.name,
      kind: sop.kind,
      before: !before.usable && old?.before.usable ? old.before : before,
      after: !after.usable && old?.after.usable ? old.after : after,
    };
    if (at >= 0) rows[at] = row;
    else rows.push(row);
    if (/kuota/.test(`${before.error || ''} ${after.error || ''}`)) {
      quotaHit = true;
      console.log(`Kuota habis saat ${sop.name}; SOP berikutnya dilewati dan hasil lamanya dipertahankan.`);
    }
    console.log(
      `${sop.name.padEnd(24)} before: usable=${before.usable} lint=${before.lintErrors}e/${before.lintWarnings}w ` +
        `score=${before.qualityScore} cov=${before.coverage}% acc=${pct(before.accuracy)} | ` +
        `after: usable=${after.usable} lint=${after.lintErrors}e/${after.lintWarnings}w score=${after.qualityScore} ` +
        `cov=${after.coverage}% acc=${pct(after.accuracy)} ai=${after.aiIssuesFirst}->${after.aiIssuesFinal} ` +
        `rounds=${after.repairRounds} q=${after.questions.length} ${r1(after.seconds)}s` +
        (before.error || after.error ? ` | errors: before=${before.error || '-'} after=${after.error || '-'}` : '')
    );
  }
  rows.sort((x, y) => BENCHMARK_SOPS.findIndex((s) => s.name === x.sop) - BENCHMARK_SOPS.findIndex((s) => s.name === y.sop));

  const usedBefore = rows.filter((r) => r.before.usable);
  const usedAfter = rows.filter((r) => r.after.usable);
  const summary = {
    model,
    date: new Date().toISOString().slice(0, 10),
    sops: rows.length,
    before: {
      usable: usedBefore.length,
      lintErrorsTotal: usedBefore.reduce((a, r) => a + r.before.lintErrors, 0),
      lintWarningsTotal: usedBefore.reduce((a, r) => a + r.before.lintWarnings, 0),
      executableClean: usedBefore.filter((r) => r.before.lintErrors === 0).length,
      qualityAvg: avg(usedBefore.map((r) => r.before.qualityScore)),
      coverageAvg: avg(usedBefore.map((r) => r.before.coverage)),
      accuracyAvg: avg(usedBefore.map((r) => r.before.accuracy)),
      secondsAvg: avg(usedBefore.map((r) => r.before.seconds)),
    },
    after: {
      usable: usedAfter.length,
      lintErrorsTotal: usedAfter.reduce((a, r) => a + r.after.lintErrors, 0),
      lintWarningsTotal: usedAfter.reduce((a, r) => a + r.after.lintWarnings, 0),
      executableClean: usedAfter.filter((r) => r.after.lintErrors === 0).length,
      qualityAvg: avg(usedAfter.map((r) => r.after.qualityScore)),
      coverageAvg: avg(usedAfter.map((r) => r.after.coverage)),
      accuracyAvg: avg(usedAfter.map((r) => r.after.accuracy)),
      secondsAvg: avg(usedAfter.map((r) => r.after.seconds)),
      repairedSops: rows.filter((r) => r.after.repairRounds > 0).length,
      aiIssuesFirstTotal: rows.reduce((a, r) => a + (r.after.aiIssuesFirst || 0), 0),
      aiIssuesFinalTotal: rows.reduce((a, r) => a + (r.after.aiIssuesFinal || 0), 0),
      questionsTotal: rows.reduce((a, r) => a + r.after.questions.length, 0),
    },
  };

  mkdirSync('docs/benchmark', { recursive: true });
  writeFileSync('docs/benchmark/results.json', JSON.stringify({ summary, rows }, null, 2) + '\n');
  writeFileSync('docs/benchmark/README.md', renderMarkdown(summary, rows));
  console.log('\n' + JSON.stringify(summary, null, 2));
  console.log('\nWrote docs/benchmark/results.json and docs/benchmark/README.md');
}

function quotaNote(rows: Row[]): string {
  const hit = rows.filter((r) => /kuota/.test(`${r.before.error || ''} ${r.after.error || ''}`));
  if (!hit.length) return '';
  return `
> **Hasil sementara.** ${hit.length} SOP belum punya hasil karena kuota API harian model habis di tengah run, bukan karena pipeline gagal. Ringkasan di bawah hanya menghitung SOP yang selesai. Ulangi SOP tersebut setelah kuota pulih: \`npm run benchmark:report -- ${model} --failed\`
`;
}

function renderMarkdown(s: any, rows: Row[]): string {
  const b = s.before;
  const a = s.after;
  const line = (r: Row) =>
    `| ${r.sop} | ${r.kind} | ${r.before.usable ? `${r.before.lintErrors}` : `gagal${r.before.error ? ` (${r.before.error})` : ''}`} | ` +
    `${r.after.usable ? `${r.after.lintErrors}` : `gagal${r.after.error ? ` (${r.after.error})` : ''}`} | ` +
    `${r.before.usable ? r.before.qualityScore : '-'} → ${r.after.usable ? r.after.qualityScore : '-'} | ` +
    `${r.before.usable ? `${r.before.coverage}%` : '-'} → ${r.after.usable ? `${r.after.coverage}%` : '-'} | ` +
    `${r.before.usable ? pct(r.before.accuracy) : '-'} → ${r.after.usable ? pct(r.after.accuracy) : '-'} | ` +
    `${r.after.aiIssuesFirst ?? '-'} → ${r.after.aiIssuesFinal ?? '-'} | ${r.after.questions.length} | ${r1(r.after.seconds)} s |`;
  return `# Benchmark Flowles: sebelum vs sesudah

Model: \`${s.model}\` untuk kedua pipeline · tanggal: ${s.date} · ${s.sops} SOP fiktif (\`tests/fixtures/benchmarkSops.ts\`)

- **Sebelum**: pipeline Flowles pada commit \`83b44f9\` (prompt, parser, dan generator XML lama; dibekukan di \`scripts/baseline/\`).
- **Sesudah**: pipeline saat ini (prompt dengan aturan bpmn.id + JSON schema, loop perbaikan AI, normalisasi, pengayaan executable).

Ulangi dengan: \`npm run benchmark:report -- ${s.model}\`

## Ringkasan
${quotaNote(rows)}
| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Diagram yang bisa dipakai | ${b.usable}/${s.sops} | ${a.usable}/${s.sops} |
| Galat bpmnlint + kesiapan engine (total) | ${b.lintErrorsTotal} | ${a.lintErrorsTotal} |
| Diagram tanpa galat (siap dijalankan engine) | ${b.executableClean}/${s.sops} | ${a.executableClean}/${s.sops} |
| Skor kualitas bpmn.id (rata-rata) | ${r1(b.qualityAvg)} | ${r1(a.qualityAvg)} |
| Cakupan SOP (rata-rata) | ${r1(b.coverageAvg)}% | ${r1(a.coverageAvg)}% |
| Akurasi terhadap ground truth (rata-rata) | ${pct(b.accuracyAvg)} | ${pct(a.accuracyAvg)} |
| Waktu per SOP (rata-rata, SOP yang selesai) | ${r1(b.secondsAvg)} s | ${r1(a.secondsAvg)} s |

Sesudah, loop perbaikan AI berjalan pada ${a.repairedSops} SOP (temuan yang perlu AI: ${a.aiIssuesFirstTotal} → ${a.aiIssuesFinalTotal}), dan AI mengajukan ${a.questionsTotal} pertanyaan klarifikasi untuk hal yang tidak dijelaskan SOP.

## Per SOP

| SOP | Jenis | Galat sebelum | Galat sesudah | Skor | Cakupan | Akurasi | Temuan AI (awal → akhir) | Pertanyaan | Waktu |
|---|---|---|---|---|---|---|---|---|---|
${rows.map(line).join('\n')}

## Cara mengukur

- **Galat**: \`bpmnlint\` aturan \`recommended\` ditambah pemeriksaan kesiapan engine Flowles (\`executable/*\`: default flow, ekspresi kondisi, penanggung jawab user task, implementasi service task, format timer) pada XML swimlane.
- **Skor kualitas**: \`lib/validation/quality.ts\` (aturan katalog bpmn.id dan konvensi penamaan), 0–100.
- **Cakupan SOP**: persentase kalimat langkah SOP yang tergambar di diagram (\`lib/ai/trace.ts\`).
- **Akurasi**: rata-rata dari (a) pelaksana yang muncul sebagai lane, (b) keputusan yang tergambar, (c) pekerjaan paralel bila SOP menyebutnya, (d) timer/SLA bila SOP menyebutnya, dibanding ground truth di \`tests/fixtures/benchmarkSops.ts\`.
- Hasil LLM tidak deterministik; angka bisa sedikit berbeda antar-run.
`;
}

main();
