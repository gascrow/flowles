/**
 * Proof that Flowles output really runs: every diagram is deployed to a Camunda 7 engine through its
 * REST API, one instance is started, and the script plays every participant until the instance ends:
 * user tasks are completed (decision variables set from the diagram's own condition expressions),
 * external (service) tasks are fetched and completed by topic, and waiting timers are executed.
 *
 *   CAMUNDA_URL=http://localhost:8090/engine-rest npm run engine:run [-- extra.bpmn ...]
 *
 * Writes docs/benchmark/engine-run.json and prints a table. Exits non-zero when any instance does not
 * reach an end event.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';
import { parseDynamicSopNarrative } from '../lib/ai/dynamicParser';
import { SAMPLES, NARRATIVES } from '../tests/fixtures/sopSamples';
import { ensureEngineReady } from '../lib/bpmn/engineReady';

const BASE = (process.env.CAMUNDA_URL || 'http://localhost:8090/engine-rest').replace(/\/$/, '');
const MAX_STEPS = 80;

async function api(path: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method || 'GET'} ${path} → ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const NEGATIVE = /tidak|tolak|ditolak|revisi|kurang|belum|gagal|batal|kembali/i;

/**
 * Answers to the diagram's decisions, as a process participant would give them: each decision variable
 * gets the value of a non-negative branch, or a value matching no condition (so the default branch is
 * taken) when the only conditioned branch is a negative one such as "revisi". The answers rotate when a
 * step repeats, so a loop is left the way a real user would leave it.
 */
function decisionOptions(xml: string): Map<string, string[]> {
  const opts = new Map<string, string[]>();
  for (const m of Array.from(xml.matchAll(/\$\{\s*([A-Za-z_]\w*)\s*==\s*(?:'|&#39;|&apos;)([^'&]+)(?:'|&#39;|&apos;)\s*\}/g))) {
    opts.set(m[1], [...(opts.get(m[1]) || []), m[2]]);
  }
  for (const [k, values] of Array.from(opts.entries())) {
    const positive = values.filter((v) => !NEGATIVE.test(v));
    opts.set(k, [...positive, '__lainnya__', ...values.filter((v) => NEGATIVE.test(v))]);
  }
  return opts;
}
function decisionVariables(opts: Map<string, string[]>, round: number): Record<string, { value: string; type: 'String' }> {
  const out: Record<string, { value: string; type: 'String' }> = {};
  for (const [k, values] of Array.from(opts.entries())) out[k] = { value: values[round % values.length], type: 'String' };
  return out;
}

interface RunResult {
  name: string;
  deployed: boolean;
  completed: boolean;
  userTasks: number;
  externalTasks: number;
  timers: number;
  steps: number;
  error?: string;
}

async function runOne(name: string, xml: string): Promise<RunResult> {
  const r: RunResult = { name, deployed: false, completed: false, userTasks: 0, externalTasks: 0, timers: 0, steps: 0 };
  try {
    const form = new FormData();
    form.append('deployment-name', `flowles-${name}`);
    form.append('deploy-changed-only', 'false');
    form.append('data', new Blob([xml], { type: 'text/xml' }), `${name.replace(/[^\w-]+/g, '_')}.bpmn`);
    const dep = await fetch(`${BASE}/deployment/create`, { method: 'POST', body: form });
    const depJson = await dep.json();
    if (!dep.ok) throw new Error(`deploy → ${dep.status}: ${JSON.stringify(depJson).slice(0, 300)}`);
    const defs = Object.values(depJson.deployedProcessDefinitions || {}) as Array<{ id: string }>;
    if (!defs.length) throw new Error('tidak ada process definition yang ter-deploy (isExecutable?)');
    r.deployed = true;

    const options = decisionOptions(xml);
    let round = 0;
    let variables = decisionVariables(options, round);
    const seen = new Map<string, number>();
    const inst = await api(`/process-definition/${defs[0].id}/start`, { method: 'POST', body: JSON.stringify({ variables }) });
    const pid = inst.id;
    const topics = Array.from(new Set(Array.from(xml.matchAll(/camunda:topic="([^"]+)"/g)).map((m) => m[1])));

    for (let i = 0; i < MAX_STEPS; i++) {
      const hist = await api(`/history/process-instance/${pid}`);
      if (hist.state === 'COMPLETED') {
        r.completed = true;
        break;
      }
      if (hist.state !== 'ACTIVE') throw new Error(`instance ${hist.state}`);
      r.steps++;
      const tasks = await api(`/task?processInstanceId=${pid}`);
      if (tasks.length) {
        for (const t of tasks) {
          // A step seen again means a loop (e.g. revision): answer differently this time.
          const n = (seen.get(t.taskDefinitionKey) || 0) + 1;
          seen.set(t.taskDefinitionKey, n);
          if (n > 1) variables = decisionVariables(options, ++round);
          await api(`/task/${t.id}/complete`, { method: 'POST', body: JSON.stringify({ variables }) });
          r.userTasks++;
        }
        continue;
      }
      if (topics.length) {
        const locked = await api('/external-task/fetchAndLock', {
          method: 'POST',
          body: JSON.stringify({ workerId: 'flowles-engine-run', maxTasks: 10, topics: topics.map((topicName) => ({ topicName, lockDuration: 10000 })) }),
        });
        const mine = locked.filter((t: any) => t.processInstanceId === pid);
        if (mine.length) {
          for (const t of mine) {
            await api(`/external-task/${t.id}/complete`, { method: 'POST', body: JSON.stringify({ workerId: 'flowles-engine-run', variables }) });
            r.externalTasks++;
          }
          continue;
        }
      }
      const jobs = await api(`/job?processInstanceId=${pid}`);
      if (jobs.length) {
        // Waiting timers (intermediate waits) are fired now; boundary SLA timers too if nothing else is left.
        await api(`/job/${jobs[0].id}/execute`, { method: 'POST' });
        r.timers++;
        continue;
      }
      throw new Error('instance macet: tidak ada task, external task, atau timer');
    }
    if (!r.completed) throw new Error(`belum selesai setelah ${MAX_STEPS} langkah`);
  } catch (err) {
    r.error = err instanceof Error ? err.message : String(err);
  }
  return r;
}

async function main() {
  const engine = await api('/engine');
  const version = await api('/version').catch(() => ({ version: '?' }));
  const cases: Array<{ name: string; xml: string }> = [
    ...SAMPLES.map((s) => ({ name: s.name, xml: generateBpmnXml(s.process, { isSwimlane: true }) })),
    ...NARRATIVES.map((n) => ({ name: n.name, xml: generateBpmnXml(parseDynamicSopNarrative(n.text), { isSwimlane: true }) })),
    // Saved files are run exactly as the app exports them (the export makes older files engine-ready).
    ...process.argv.slice(2).map((f) => ({ name: basename(f).replace(/\.bpmn$/, ''), xml: ensureEngineReady(readFileSync(f, 'utf8')) })),
  ];
  const results: RunResult[] = [];
  for (const c of cases) {
    const r = await runOne(c.name, c.xml);
    results.push(r);
    console.log(
      `${r.completed ? 'OK  ' : 'FAIL'} ${c.name.padEnd(42).slice(0, 42)} user=${r.userTasks} service=${r.externalTasks} timer=${r.timers}${r.error ? `  ${r.error}` : ''}`
    );
  }
  const ok = results.filter((r) => r.completed).length;
  const summary = {
    engine: `Camunda Platform 7 Run ${version.version} (${engine.map((e: any) => e.name).join(', ')})`,
    ranAt: new Date().toISOString(),
    diagrams: results.length,
    completed: ok,
    userTasks: results.reduce((n, r) => n + r.userTasks, 0),
    externalTasks: results.reduce((n, r) => n + r.externalTasks, 0),
    timers: results.reduce((n, r) => n + r.timers, 0),
    results,
  };
  writeFileSync('docs/benchmark/engine-run.json', JSON.stringify(summary, null, 2));
  console.log(`\n${ok}/${results.length} instance selesai sampai end event di ${summary.engine}`);
  if (ok !== results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
