/**
 * Server-side BPMN 2.0 lint using bpmnlint (the official bpmn-io linter) with its `recommended` rules.
 *
 * Rules are resolved from a static map instead of bpmnlint's NodeResolver, because the Next.js server
 * bundle cannot follow the resolver's dynamic `require` calls.
 */
// bpmn-moddle is ESM-only and its types are not visible to the `node` module resolution used by the
// test build; bpmnlint ships CommonJS without declarations. Both are loaded with `require`.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const bpmnModdleModule = require('bpmn-moddle');
const BpmnModdle = bpmnModdleModule.BpmnModdle || bpmnModdleModule.default || bpmnModdleModule;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const camundaDescriptor = require('camunda-bpmn-moddle/resources/camunda.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Linter } = require('bpmnlint');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const StaticResolver = require('bpmnlint/lib/resolver/static-resolver');

/* eslint-disable @typescript-eslint/no-var-requires */
const RULES: Record<string, unknown> = {
  'ad-hoc-sub-process': require('bpmnlint/rules/ad-hoc-sub-process'),
  'conditional-flows': require('bpmnlint/rules/conditional-flows'),
  'end-event-required': require('bpmnlint/rules/end-event-required'),
  'event-based-gateway': require('bpmnlint/rules/event-based-gateway'),
  'event-sub-process-typed-start-event': require('bpmnlint/rules/event-sub-process-typed-start-event'),
  'fake-join': require('bpmnlint/rules/fake-join'),
  global: require('bpmnlint/rules/global'),
  'label-required': require('bpmnlint/rules/label-required'),
  'link-event': require('bpmnlint/rules/link-event'),
  'no-bpmndi': require('bpmnlint/rules/no-bpmndi'),
  'no-complex-gateway': require('bpmnlint/rules/no-complex-gateway'),
  'no-disconnected': require('bpmnlint/rules/no-disconnected'),
  'no-duplicate-sequence-flows': require('bpmnlint/rules/no-duplicate-sequence-flows'),
  'no-gateway-join-fork': require('bpmnlint/rules/no-gateway-join-fork'),
  'no-implicit-split': require('bpmnlint/rules/no-implicit-split'),
  'no-implicit-end': require('bpmnlint/rules/no-implicit-end'),
  'no-implicit-start': require('bpmnlint/rules/no-implicit-start'),
  'no-inclusive-gateway': require('bpmnlint/rules/no-inclusive-gateway'),
  'no-multi-instance-termination': require('bpmnlint/rules/no-multi-instance-termination'),
  'no-overlapping-elements': require('bpmnlint/rules/no-overlapping-elements'),
  'single-blank-start-event': require('bpmnlint/rules/single-blank-start-event'),
  'single-event-definition': require('bpmnlint/rules/single-event-definition'),
  'start-event-required': require('bpmnlint/rules/start-event-required'),
  'sub-process-blank-start-event': require('bpmnlint/rules/sub-process-blank-start-event'),
  'superfluous-gateway': require('bpmnlint/rules/superfluous-gateway'),
  'superfluous-label': require('bpmnlint/rules/superfluous-label'),
  'superfluous-termination': require('bpmnlint/rules/superfluous-termination'),
};
/* eslint-enable @typescript-eslint/no-var-requires */

// eslint-disable-next-line @typescript-eslint/no-var-requires
const RECOMMENDED: { rules: Record<string, string> } = require('bpmnlint/config/recommended');

export interface BpmnLintIssue {
  /** bpmnlint rule name, or `executable/<check>` for Flowles' engine-readiness checks. */
  rule: string;
  elementId: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface BpmnLintResult {
  errors: number;
  warnings: number;
  issues: BpmnLintIssue[];
  /** XML parse warnings from bpmn-moddle (unknown elements or attributes, broken references). */
  parseWarnings: string[];
}

/** Indonesian messages for bpmnlint rules, for non-technical users. Unknown rules keep the original text. */
const MESSAGES_ID: Record<string, string> = {
  'conditional-flows': 'Cabang keputusan belum punya kondisi.',
  'end-event-required': 'Proses belum punya titik akhir (End Event).',
  'start-event-required': 'Proses belum punya titik mulai (Start Event).',
  'fake-join': 'Beberapa alur masuk ke langkah ini tanpa gateway penggabung.',
  'label-required': 'Elemen belum punya nama.',
  'no-disconnected': 'Elemen tidak terhubung ke alur proses.',
  'no-duplicate-sequence-flows': 'Ada alur ganda di antara dua langkah yang sama.',
  'no-gateway-join-fork': 'Gateway sekaligus menggabung dan memecah alur.',
  'no-implicit-split': 'Langkah bercabang tanpa gateway.',
  'no-implicit-end': 'Alur berhenti di langkah ini tanpa End Event.',
  'no-implicit-start': 'Langkah ini tidak didahului apa pun (tanpa Start Event).',
  'no-overlapping-elements': 'Elemen saling bertumpuk di diagram.',
  'single-blank-start-event': 'Ada lebih dari satu Start Event.',
  'superfluous-gateway': 'Gateway hanya punya satu jalur masuk dan satu keluar.',
  'superfluous-label': 'Label pada alur ini tidak diperlukan.',
  'no-complex-gateway': 'Complex gateway sebaiknya tidak dipakai.',
  'no-inclusive-gateway': 'Inclusive gateway sulit dibaca; pertimbangkan exclusive atau parallel gateway.',
  'no-bpmndi': 'Elemen tidak punya posisi gambar di diagram.',
};

const cache: Record<string, unknown> = {};
for (const [name, rule] of Object.entries(RULES)) cache[`rule:bpmnlint/${name}`] = rule;

export async function lintBpmnXml(xml: string): Promise<BpmnLintResult> {
  const moddle = new BpmnModdle({ camunda: camundaDescriptor });
  const { rootElement, warnings } = await moddle.fromXML(xml);

  const linter = new Linter({
    config: { rules: RECOMMENDED.rules },
    resolver: new StaticResolver(cache),
  });
  const report: Record<string, Array<{ id: string; message: string; category: string }>> =
    await linter.lint(rootElement);

  const issues: BpmnLintIssue[] = [];
  for (const [rule, entries] of Object.entries(report)) {
    for (const e of entries) {
      issues.push({
        rule,
        elementId: e.id,
        message: MESSAGES_ID[rule] || e.message,
        severity: e.category === 'error' ? 'error' : 'warning',
      });
    }
  }

  issues.push(...checkExecutable(rootElement));

  return {
    errors: issues.filter((i) => i.severity === 'error').length,
    warnings: issues.filter((i) => i.severity === 'warning').length,
    issues,
    parseWarnings: warnings.map((w: { message: string }) => w.message),
  };
}

const ISO_DURATION = /^P(?!$)(\d+Y)?(\d+M)?(\d+W)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+S)?)?$/;

/**
 * Engine-readiness checks that bpmnlint does not cover (bpmnlint checks the model, not whether a
 * BPMS can run it). Target: Camunda 7 dialect.
 */
export function checkExecutable(definitions: any): BpmnLintIssue[] {
  const issues: BpmnLintIssue[] = [];
  const report = (rule: string, elementId: string, message: string, severity: 'error' | 'warning' = 'error') =>
    issues.push({ rule: `executable/${rule}`, elementId, message, severity });

  const processes = (definitions.rootElements || []).filter((e: any) => e.$type === 'bpmn:Process');
  for (const proc of processes) {
    if (!proc.isExecutable) report('is-executable', proc.id, 'Proses belum ditandai isExecutable="true".');
    if (!proc.historyTimeToLive) {
      report('history-ttl', proc.id, 'camunda:historyTimeToLive belum diisi (wajib untuk deploy ke Camunda 7.20+).', 'warning');
    }

    for (const el of proc.flowElements || []) {
      switch (el.$type) {
        case 'bpmn:ExclusiveGateway': {
          const out = el.outgoing || [];
          if (out.length < 2) break;
          if (!el.default) {
            report('xor-default', el.id, `Gateway "${el.name || el.id}" tidak punya default flow: token bisa macet bila tidak ada kondisi yang benar.`);
          }
          for (const f of out) {
            if (f === el.default) continue;
            const body = f.conditionExpression?.body?.trim();
            if (!body) report('condition-expression', f.id, `Cabang "${f.name || f.id}" tidak punya ekspresi kondisi.`);
            else if (!/^\$\{[\s\S]+\}$/.test(body)) {
              report('condition-expression', f.id, `Kondisi "${body}" bukan ekspresi engine (contoh: \${status == 'disetujui'}).`);
            }
          }
          break;
        }
        case 'bpmn:UserTask':
          if (!el.assignee && !el.candidateGroups && !el.candidateUsers) {
            report('user-task-assignment', el.id, `User task "${el.name || el.id}" belum punya penanggung jawab (assignee / candidateGroups).`);
          }
          break;
        case 'bpmn:ServiceTask':
          if (!el.type && !el.class && !el.expression && !el.delegateExpression) {
            report('service-task-implementation', el.id, `Service task "${el.name || el.id}" belum punya implementasi (external topic / class / expression).`);
          }
          break;
        case 'bpmn:IntermediateCatchEvent':
        case 'bpmn:BoundaryEvent':
          for (const def of el.eventDefinitions || []) {
            if (def.$type !== 'bpmn:TimerEventDefinition') continue;
            const body = (def.timeDuration || def.timeDate || def.timeCycle)?.body?.trim();
            if (!body) report('timer-definition', el.id, `Timer "${el.name || el.id}" belum punya durasi.`);
            else if (def.timeDuration && !ISO_DURATION.test(body) && !body.startsWith('${')) {
              report('timer-definition', el.id, `Durasi timer "${body}" bukan format ISO 8601 (contoh: P2D, PT4H).`);
            }
          }
          break;
      }
    }
  }
  return issues;
}
