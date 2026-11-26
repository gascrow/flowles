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
import { createEngineClient, type EngineRunResult } from '../lib/engine/camunda';

const BASE = (process.env.CAMUNDA_URL || 'http://localhost:8090/engine-rest').replace(/\/$/, '');
const engine = createEngineClient(BASE, 30000);
const api = engine.api;
const runOne = engine.run;

async function main() {
  const engines = await api('/engine');
  const version = await api('/version').catch(() => ({ version: '?' }));
  const cases: Array<{ name: string; xml: string }> = [
    ...SAMPLES.map((s) => ({ name: s.name, xml: generateBpmnXml(s.process, { isSwimlane: true }) })),
    ...NARRATIVES.map((n) => ({ name: n.name, xml: generateBpmnXml(parseDynamicSopNarrative(n.text), { isSwimlane: true }) })),
    // Saved files are run exactly as the app exports them (the export makes older files engine-ready).
    ...process.argv.slice(2).map((f) => ({ name: basename(f).replace(/\.bpmn$/, ''), xml: ensureEngineReady(readFileSync(f, 'utf8')) })),
  ];
  const results: EngineRunResult[] = [];
  for (const c of cases) {
    const r = await runOne(c.name, c.xml);
    results.push(r);
    console.log(
      `${r.completed ? 'OK  ' : 'FAIL'} ${c.name.padEnd(42).slice(0, 42)} user=${r.userTasks} service=${r.externalTasks} timer=${r.timers}${r.error ? `  ${r.error}` : ''}`
    );
  }
  const ok = results.filter((r) => r.completed).length;
  const summary = {
    engine: `Camunda Platform 7 Run ${version.version} (${engines.map((e: any) => e.name).join(', ')})`,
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
