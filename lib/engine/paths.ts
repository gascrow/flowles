import { decisionOptions, type EngineRunResult } from './camunda';

/**
 * "Uji semua jalur": every decision branch of the diagram is driven on the real engine before deploy.
 * A notation validator only checks the picture; this checks how the process behaves when it runs:
 * which answers lead to which end, which branch is never reached, and which path loops forever.
 */

export interface Branch {
  gatewayId: string;
  gatewayName: string;
  flowId: string;
  label: string;
  targetId: string;
  isDefault: boolean;
}

export interface Scenario {
  id: string;
  /** Deadline scenario: this boundary timer fires while its task waits. */
  fireTimer?: { boundaryId: string; taskId: string };
  /** Variable → value given at the first decision of that variable. */
  answers: Record<string, string>;
  /** Readable answers: "Disetujui?" → "Ya". */
  labels: Array<{ question: string; answer: string }>;
}

export interface ScenarioResult extends Scenario {
  completed: boolean;
  endEvent?: string;
  userTasks: number;
  steps: number;
  error?: string;
  processInstanceId?: string;
}

export interface PathReport {
  scenarios: ScenarioResult[];
  branches: Array<Branch & { covered: boolean }>;
  endEvents: Array<{ id: string; name: string; reached: boolean }>;
  /** Flow nodes (tasks, events, gateways) never passed in any scenario. */
  unreached: Array<{ id: string; name: string; type: string }>;
  totals: { scenarios: number; completed: number; branches: number; branchesCovered: number; endEvents: number; endEventsReached: number };
  /** True when the scenario list was cut down from the full combination. */
  sampled: boolean;
}

export const MAX_SCENARIOS = 16;

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

interface Node {
  id: string;
  name: string;
  type: string;
}

/** Flow nodes of the first process (lanes, pools and diagram info are ignored). */
export function flowNodes(xml: string): Node[] {
  const out: Node[] = [];
  const re = /<(?:bpmn:)?(startEvent|endEvent|userTask|serviceTask|manualTask|task|sendTask|receiveTask|scriptTask|businessRuleTask|exclusiveGateway|parallelGateway|inclusiveGateway|intermediateCatchEvent|intermediateThrowEvent|boundaryEvent|callActivity|subProcess)\b([^>]*)>/g;
  for (const m of Array.from(xml.matchAll(re))) {
    const id = attr(m[2], 'id');
    if (id) out.push({ id, name: decode(attr(m[2], 'name') || ''), type: m[1] });
  }
  return out;
}

interface Flow {
  id: string;
  source: string;
  target: string;
  name: string;
  expression: string;
}

export function sequenceFlows(xml: string): Flow[] {
  const out: Flow[] = [];
  const re = /<(?:bpmn:)?sequenceFlow\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:bpmn:)?sequenceFlow>)/g;
  for (const m of Array.from(xml.matchAll(re))) {
    const id = attr(m[1], 'id');
    if (!id) continue;
    const expr = m[2]?.match(/<(?:bpmn:)?conditionExpression\b[^>]*>([\s\S]*?)<\/(?:bpmn:)?conditionExpression>/)?.[1] || '';
    out.push({ id, source: attr(m[1], 'sourceRef') || '', target: attr(m[1], 'targetRef') || '', name: decode(attr(m[1], 'name') || ''), expression: decode(expr.replace(/<!\[CDATA\[|\]\]>/g, '').trim()) });
  }
  return out;
}

/** Every outgoing branch of a forking exclusive gateway. */
export function decisionBranches(xml: string): Branch[] {
  const nodes = flowNodes(xml);
  const flows = sequenceFlows(xml);
  const out: Branch[] = [];
  for (const gw of nodes.filter((n) => n.type === 'exclusiveGateway' || n.type === 'inclusiveGateway')) {
    const outgoing = flows.filter((f) => f.source === gw.id);
    if (outgoing.length < 2) continue;
    const gwTag = xml.match(new RegExp(`<(?:bpmn:)?(?:exclusive|inclusive)Gateway\\b[^>]*\\bid="${gw.id}"[^>]*>`))?.[0] || '';
    const def = attr(gwTag, 'default');
    for (const f of outgoing) {
      out.push({ gatewayId: gw.id, gatewayName: gw.name || 'Keputusan', flowId: f.id, label: f.name || (f.id === def ? 'Lainnya' : f.expression), targetId: f.target, isDefault: f.id === def });
    }
  }
  return out;
}

/** What a scenario answer means in words: the branch whose expression tests that value, else the default. */
function answerLabel(xml: string, variable: string, value: string): { question: string; answer: string } {
  const branches = decisionBranches(xml);
  const hit = branches.find((b) => new RegExp(`\\$\\{\\s*${variable}\\s*==\\s*'${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'\\s*\\}`).test(sequenceFlows(xml).find((f) => f.id === b.flowId)?.expression || ''));
  const gatewayOf = hit || branches.find((b) => b.isDefault && sequenceFlows(xml).some((f) => f.source === b.gatewayId && f.expression.includes(variable)));
  const question = gatewayOf?.gatewayName || variable;
  if (hit) return { question, answer: hit.label };
  const def = branches.find((b) => b.isDefault && b.gatewayId === gatewayOf?.gatewayId);
  return { question, answer: def ? def.label : 'Jalur lain' };
}

/**
 * Scenarios to run: every combination of decision answers when there are at most MAX_SCENARIOS,
 * otherwise a baseline plus each answer of each decision once (every branch still gets a scenario).
 */
export function buildScenarios(xml: string): { scenarios: Scenario[]; sampled: boolean } {
  const opts = decisionOptions(xml);
  const vars = Array.from(opts.keys());
  const label = (answers: Record<string, string>) => vars.map((v) => answerLabel(xml, v, answers[v]));
  if (!vars.length) return { scenarios: [{ id: 'S1', answers: {}, labels: [] }], sampled: false };
  const total = vars.reduce((n, v) => n * (opts.get(v)!.length), 1);
  const combos: Record<string, string>[] = [];
  if (total <= MAX_SCENARIOS) {
    const walk = (i: number, acc: Record<string, string>) => {
      if (i === vars.length) return void combos.push({ ...acc });
      for (const value of opts.get(vars[i])!) walk(i + 1, { ...acc, [vars[i]]: value });
    };
    walk(0, {});
  } else {
    const base = Object.fromEntries(vars.map((v) => [v, opts.get(v)![0]]));
    combos.push(base);
    for (const v of vars) for (const value of opts.get(v)!.slice(1)) combos.push({ ...base, [v]: value });
  }
  const scenarios: Scenario[] = combos.slice(0, MAX_SCENARIOS * 2).map((answers, i) => ({ id: `S${i + 1}`, answers, labels: label(answers) }));
  // Deadline paths: for every timer on a task, one run in which the deadline passes (escalation, reminder).
  const base = combos[0] || {};
  const names = new Map(flowNodes(xml).map((n) => [n.id, n.name]));
  for (const t of boundaryTimers(xml).slice(0, MAX_SCENARIOS)) {
    scenarios.push({
      id: `S${scenarios.length + 1}`,
      answers: base,
      fireTimer: { boundaryId: t.boundaryId, taskId: t.taskId },
      labels: [{ question: `Batas waktu "${names.get(t.taskId) || t.taskId}"`, answer: 'terlewat' }, ...label(base)],
    });
  }
  return { scenarios, sampled: total > MAX_SCENARIOS };
}

/** Boundary timer events and the task each one watches. */
export function boundaryTimers(xml: string): Array<{ boundaryId: string; taskId: string }> {
  return Array.from(xml.matchAll(/<(?:bpmn:)?boundaryEvent\b([^>]*)>([\s\S]*?)<\/(?:bpmn:)?boundaryEvent>/g))
    .filter((m) => /timerEventDefinition/.test(m[2]))
    .map((m) => ({ boundaryId: m[1].match(/\bid="([^"]+)"/)?.[1] || '', taskId: m[1].match(/attachedToRef="([^"]+)"/)?.[1] || '' }))
    .filter((t) => t.boundaryId && t.taskId);
}

/** Coverage of branches, end events and nodes over the scenario runs. */
export function coverage(xml: string, results: Array<{ visited?: string[] }>, scenarios: ScenarioResult[], sampled: boolean): PathReport {
  const nodes = flowNodes(xml);
  const visitedSets = results.map((r) => new Set(r.visited || []));
  const all = new Set(visitedSets.flatMap((s) => Array.from(s)));
  const branches = decisionBranches(xml).map((b) => ({ ...b, covered: visitedSets.some((s) => s.has(b.gatewayId) && s.has(b.targetId)) }));
  const ends = nodes.filter((n) => n.type === 'endEvent').map((n) => ({ id: n.id, name: n.name || 'Selesai', reached: all.has(n.id) }));
  const unreached = nodes.filter((n) => !all.has(n.id));
  return {
    scenarios,
    branches,
    endEvents: ends,
    unreached,
    sampled,
    totals: {
      scenarios: scenarios.length,
      completed: scenarios.filter((s) => s.completed).length,
      branches: branches.length,
      branchesCovered: branches.filter((b) => b.covered).length,
      endEvents: ends.length,
      endEventsReached: ends.filter((e) => e.reached).length,
    },
  };
}

type Client = {
  deploy: (name: string, xml: string) => Promise<{ deploymentId: string; processDefinitionId: string }>;
  runInstance: (r: EngineRunResult, defId: string, xml: string, answers?: Record<string, string>, businessKey?: string, fireTimer?: { boundaryId: string; taskId: string }) => Promise<EngineRunResult>;
};

/** Deploy once, run one instance per scenario, and report coverage. */
export async function runAllPaths(client: Client, name: string, xml: string): Promise<PathReport & { processDefinitionId: string }> {
  const { processDefinitionId } = await client.deploy(name, xml);
  const { scenarios, sampled } = buildScenarios(xml);
  const nodes = flowNodes(xml);
  const nameOf = new Map(nodes.map((n) => [n.id, n.name]));
  const runs: EngineRunResult[] = [];
  const results: ScenarioResult[] = [];
  for (const sc of scenarios) {
    const r = await client.runInstance(
      { name, deployed: true, completed: false, userTasks: 0, externalTasks: 0, timers: 0, steps: 0, trace: [] },
      processDefinitionId,
      xml,
      sc.answers,
      `flowles-jalur-${sc.id}`,
      sc.fireTimer
    );
    runs.push(r);
    const end = nodes.find((n) => n.type === 'endEvent' && r.visited?.includes(n.id));
    results.push({ ...sc, completed: r.completed, endEvent: end ? nameOf.get(end.id) || 'Selesai' : undefined, userTasks: r.userTasks, steps: r.steps, error: r.error, processInstanceId: r.processInstanceId });
  }
  return { ...coverage(xml, runs, results, sampled), processDefinitionId };
}
