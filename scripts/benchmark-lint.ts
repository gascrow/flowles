/**
 * Lint every sample SOP through the XML generator with bpmnlint `recommended` and print the totals.
 * Run with: npm run benchmark:lint
 */
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';
import { lintBpmnXml } from '../lib/bpmn/lint';
import { parseDynamicSopNarrative } from '../lib/ai/dynamicParser';
import { SAMPLES, NARRATIVES } from '../tests/fixtures/sopSamples';
import type { SOPProcessExtraction } from '../lib/types/process';

async function main() {
  const cases: Array<{ name: string; process: SOPProcessExtraction }> = [
    ...SAMPLES,
    ...NARRATIVES.map((n) => ({ name: n.name, process: parseDynamicSopNarrative(n.text) })),
  ];

  let errors = 0;
  let warnings = 0;
  let parseWarnings = 0;
  const byRule = new Map<string, number>();

  for (const c of cases) {
    for (const isSwimlane of [false, true]) {
      const result = await lintBpmnXml(generateBpmnXml(c.process, { isSwimlane }));
      errors += result.errors;
      warnings += result.warnings;
      parseWarnings += result.parseWarnings.length;
      for (const i of result.issues) byRule.set(i.rule, (byRule.get(i.rule) || 0) + 1);
      console.log(
        `${c.name.padEnd(22)} ${(isSwimlane ? 'swimlane' : 'flat').padEnd(9)} ` +
          `error=${result.errors} warning=${result.warnings} parse=${result.parseWarnings.length}`
      );
    }
  }

  console.log('\nPer rule:');
  for (const [rule, n] of Array.from(byRule.entries()).sort((a, b) => b[1] - a[1])) console.log(`  ${rule}: ${n}`);
  console.log(`\nTOTAL diagrams=${cases.length * 2} error=${errors} warning=${warnings} parse=${parseWarnings}`);
}

main();
