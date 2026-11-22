/**
 * Export the hand-made reference diagrams to docs/benchmark/reference/*.bpmn, lint them, and print
 * their size (used for the manual-effort estimate). Run with: npm run export:reference
 */
import { mkdirSync, writeFileSync } from 'fs';
import { prepareProcess } from '../lib/bpmn/executable';
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';
import { lintBpmnXml } from '../lib/bpmn/lint';
import { analyzeProcess } from '../lib/validation/quality';
import { REFERENCE_PROCESSES } from '../tests/fixtures/referenceProcesses';

async function main() {
  mkdirSync('docs/benchmark/reference', { recursive: true });
  for (const { sop, process } of REFERENCE_PROCESSES) {
    const prepared = prepareProcess(process);
    const xml = generateBpmnXml(prepared, { isSwimlane: true });
    writeFileSync(`docs/benchmark/reference/${sop}.bpmn`, xml);
    const lint = await lintBpmnXml(xml);
    const quality = analyzeProcess(prepared);
    const lanes = new Set(prepared.elements.map((e) => e.actor)).size;
    console.log(
      `${sop}: ${prepared.elements.length} elements, ${prepared.flows.length} flows, ${lanes} lanes | ` +
        `lint ${lint.errors}e/${lint.warnings}w | score ${quality.score} | coverage ${quality.coverage?.percent}%`
    );
  }
}

main();
