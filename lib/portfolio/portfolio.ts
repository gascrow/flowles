import type { SOPProcessExtraction } from '../types/process';
import { prepareProcess, toIsoDuration } from '../bpmn/executable';
import { analyzeApprovals, formatMinutes, isoToMinutes } from '../validation/approvals';
import { wordsMatch } from '../ai/trace';

/**
 * Peta SOP: all of an organisation's SOPs at once instead of one diagram at a time.
 * - conflicts: the same position doing the same kind of step with different deadlines in different SOPs;
 * - workload: how many SOPs, steps and approvals each position carries, and the deadline time it owes;
 * - similar steps repeated across SOPs (candidates for one shared sub-process);
 * - a guide per position: every step it does in every SOP, with deadline, form, who it comes from and
 *   who it goes to. All computed from the diagrams, no AI.
 */

export interface SopInput {
  id: string;
  title: string;
  process: SOPProcessExtraction;
}

export interface StepRef {
  sopId: string;
  sop: string;
  elementId: string;
  step: string;
  actor: string;
  /** ISO 8601 deadline, when set. */
  sla: string | null;
  isApproval: boolean;
  forms: string[];
  from: string[];
  to: string[];
  /** Questions decided right after this step. */
  decides: string[];
  order: number;
  /** Positions of the next tasks (for hand-offs between positions). */
  toActors: string[];
  /** The next tasks themselves. */
  next: Array<{ id: string; name: string; actor: string }>;
}

export interface Conflict {
  actor: string;
  step: string;
  entries: Array<{ sopId: string; sop: string; elementId: string; step: string; sla: string | null }>;
}

export interface Workload {
  actor: string;
  sops: number;
  steps: number;
  approvals: number;
  /** Sum of the deadlines of this position's steps, minutes (steps without a deadline count 0). */
  deadlineMinutes: number;
  withoutSla: number;
}

export interface SimilarGroup {
  actor: string;
  step: string;
  sops: Array<{ sopId: string; sop: string; step: string; elementId: string; sla: string | null }>;
}

/** Work passing from one position to another: how often, and in how many SOPs. */
export interface Handoff {
  from: string;
  to: string;
  count: number;
  sops: number;
  /** Each time it happens: in which SOP, from which step to which. */
  items: Array<{ sopId: string; sop: string; fromStep: string; fromId: string; toStep: string }>;
}

/** A node of the SOP's own diagram, placed in a column by flow order. */
export interface FlowNode {
  id: string;
  kind: 'start' | 'end' | 'task' | 'decision' | 'parallel' | 'timer';
  name: string;
  actor: string;
  col: number;
  minutes: number | null;
  isApproval: boolean;
}
export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
  /** Goes back to an earlier column (a loop, e.g. "kembalikan untuk diperbaiki"). */
  back: boolean;
}

/** One SOP at a glance: its steps in order with their deadlines, and the time they add up to. */
export interface SopSummary {
  sopId: string;
  sop: string;
  steps: Array<{ step: string; actor: string; minutes: number | null; isApproval: boolean }>;
  /** The diagram itself (events, tasks, gateways and flows), for drawing it the way the editor does. */
  flow: { nodes: FlowNode[]; edges: FlowEdge[] };
  actors: number;
  approvals: number;
  /** Sum of the step deadlines: the service time if every step uses its full deadline. */
  totalMinutes: number;
  withoutSla: number;
}

export interface Portfolio {
  sops: number;
  actors: number;
  steps: StepRef[];
  conflicts: Conflict[];
  workload: Workload[];
  similar: SimilarGroup[];
  handoffs: Handoff[];
  summaries: SopSummary[];
}

const norm = (s: string | undefined) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const STOP = new Set(['dan', 'atau', 'yang', 'untuk', 'dari', 'ke', 'di', 'pada', 'dengan', 'oleh', 'serta']);
const words = (s: string) => Array.from(new Set(norm(s).split(' ').filter((w) => w.length > 2 && !STOP.has(w))));

/** Same kind of step: most words shared, Indonesian affixes ignored ("Memeriksa kelengkapan berkas" ≈ "Periksa kelengkapan"). */
export function similarSteps(a: string, b: string): boolean {
  const A = words(a);
  const B = words(b);
  if (!A.length || !B.length) return false;
  const shared = A.filter((w) => B.some((x) => wordsMatch(w, x))).length;
  return shared / Math.min(A.length, B.length) >= 0.75 && shared >= Math.min(2, Math.min(A.length, B.length));
}

/** Every user task of every SOP with its context. */
export function collectSteps(sops: SopInput[]): StepRef[] {
  const out: StepRef[] = [];
  for (const sop of sops) {
    const p = prepareProcess(sop.process);
    const byId = new Map(p.elements.map((e) => [e.id, e]));
    const approvals = new Set(analyzeApprovals(p).approvals.map((a) => a.id));
    const next = (id: string) => p.flows.filter((f) => f.sourceRef === id).map((f) => f.targetRef);
    const prev = (id: string) => p.flows.filter((f) => f.targetRef === id).map((f) => f.sourceRef);
    /** Nearest tasks over gateways and events, forward or back. */
    const nearest = (id: string, step: (x: string) => string[]) => {
      const found = new Set<string>();
      const seen = new Set<string>([id]);
      let frontier = step(id);
      for (let depth = 0; frontier.length && depth < 6; depth++) {
        const nxt: string[] = [];
        for (const x of frontier) {
          if (seen.has(x)) continue;
          seen.add(x);
          const el = byId.get(x);
          if (!el) continue;
          if (el.type === 'userTask' || el.type === 'manualTask' || el.type === 'serviceTask') found.add(x);
          else nxt.push(...step(x));
        }
        frontier = nxt;
      }
      return Array.from(found).map((x) => byId.get(x)!);
    };
    p.elements.forEach((el, order) => {
      if (el.type !== 'userTask' && el.type !== 'manualTask') return;
      const timer = p.elements.find((b) => b.type === 'boundaryTimerEvent' && b.attachedToRef === el.id);
      const sla = toIsoDuration(el.slaDuration) || (timer ? toIsoDuration(timer.timerDuration || timer.slaDuration) : null);
      const gateway = next(el.id).map((x) => byId.get(x)).find((x) => x?.type === 'exclusiveGateway');
      const describe = (t: { name: string; actor?: string }) => (t.actor && norm(t.actor) !== norm(el.actor) ? `${t.name} (${t.actor})` : t.name);
      out.push({
        sopId: sop.id,
        sop: sop.title,
        elementId: el.id,
        step: el.name,
        actor: (el.actor || 'Tanpa jabatan').trim(),
        sla,
        isApproval: approvals.has(el.id),
        forms: (el.formFields || []).filter((f) => f.id !== 'catatan' && f.type !== 'enum').map((f) => f.label),
        from: nearest(el.id, prev).map(describe),
        to: nearest(el.id, next).map(describe),
        decides: gateway?.name ? [gateway.name] : [],
        order,
        toActors: nearest(el.id, next).map((t) => (t.actor || 'Tanpa jabatan').trim()),
        next: nearest(el.id, next).map((t) => ({ id: t.id, name: t.name, actor: (t.actor || 'Tanpa jabatan').trim() })),
      });
    });
  }
  return out;
}

export function analyzePortfolio(sops: SopInput[]): Portfolio {
  const steps = collectSteps(sops);

  // Groups of similar steps by the same position across SOPs.
  const groups: StepRef[][] = [];
  for (const s of steps) {
    const g = groups.find((grp) => norm(grp[0].actor) === norm(s.actor) && similarSteps(grp[0].step, s.step));
    if (g) g.push(s);
    else groups.push([s]);
  }
  const multi = groups.filter((g) => new Set(g.map((s) => s.sopId)).size >= 2);
  const conflicts: Conflict[] = multi
    .filter((g) => new Set(g.map((s) => s.sla).filter(Boolean)).size >= 2)
    .map((g) => ({ actor: g[0].actor, step: g[0].step, entries: g.map((s) => ({ sopId: s.sopId, sop: s.sop, elementId: s.elementId, step: s.step, sla: s.sla })) }));
  const similar: SimilarGroup[] = multi
    .map((g) => ({ actor: g[0].actor, step: g[0].step, sops: g.map((s) => ({ sopId: s.sopId, sop: s.sop, step: s.step, elementId: s.elementId, sla: s.sla })) }))
    .sort((a, b) => b.sops.length - a.sops.length);

  const byActor = new Map<string, StepRef[]>();
  for (const s of steps) byActor.set(norm(s.actor), [...(byActor.get(norm(s.actor)) || []), s]);
  const workload: Workload[] = Array.from(byActor.values())
    .map((list) => ({
      actor: list[0].actor,
      sops: new Set(list.map((s) => s.sopId)).size,
      steps: list.length,
      approvals: list.filter((s) => s.isApproval).length,
      deadlineMinutes: list.reduce((n, s) => n + (isoToMinutes(s.sla) || 0), 0),
      withoutSla: list.filter((s) => !s.sla).length,
    }))
    .sort((a, b) => b.approvals - a.approvals || b.steps - a.steps);

  const handoffMap = new Map<string, { from: string; to: string; count: number; sops: Set<string>; items: Handoff['items'] }>();
  for (const s of steps) {
    for (const t of s.next) {
      const to = t.actor;
      if (norm(to) === norm(s.actor)) continue;
      const key = `${norm(s.actor)}→${norm(to)}`;
      const h = handoffMap.get(key) || { from: s.actor, to, count: 0, sops: new Set<string>(), items: [] };
      h.count += 1;
      h.sops.add(s.sopId);
      h.items.push({ sopId: s.sopId, sop: s.sop, fromStep: s.step, fromId: s.elementId, toStep: t.name });
      handoffMap.set(key, h);
    }
  }
  const handoffs: Handoff[] = Array.from(handoffMap.values())
    .map((h) => ({ from: h.from, to: h.to, count: h.count, sops: h.sops.size, items: h.items }))
    .sort((a, b) => b.count - a.count);

  const summaries: SopSummary[] = sops
    .map((sop) => {
      const flow = flowOf(sop, steps.filter((s) => s.sopId === sop.id));
      const col = new Map(flow.nodes.map((n) => [n.id, n.col]));
      // Steps in flow order (as in the diagram), not in the order the model listed them.
      const own = steps.filter((s) => s.sopId === sop.id).sort((a, b) => (col.get(a.elementId) ?? 0) - (col.get(b.elementId) ?? 0) || a.order - b.order);
      return {
        sopId: sop.id,
        sop: sop.title,
        flow,
        steps: own.map((s) => ({ step: s.step, actor: s.actor, minutes: s.sla ? isoToMinutes(s.sla) || 0 : null, isApproval: s.isApproval })),
        actors: new Set(own.map((s) => norm(s.actor))).size,
        approvals: own.filter((s) => s.isApproval).length,
        totalMinutes: own.reduce((n, s) => n + (isoToMinutes(s.sla) || 0), 0),
        withoutSla: own.filter((s) => !s.sla).length,
      };
    })
    .sort((a, b) => b.totalMinutes - a.totalMinutes);

  return { sops: sops.length, actors: workload.length, steps, conflicts, workload, similar, handoffs, summaries };
}

/**
 * The SOP's diagram as nodes and edges, each node in a column by flow order: the longest path from the
 * start, with loops (flows back to an earlier step) left out of the ordering so they do not push it on.
 */
export function flowOf(sop: SopInput, own: StepRef[]): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const p = prepareProcess(sop.process);
  const elements = p.elements.filter((e) => e.type !== 'boundaryTimerEvent');
  const ids = new Set(elements.map((e) => e.id));
  // A deadline timer sits on its task: its flow (a reminder or an escalation) leaves from that task.
  const host = new Map(p.elements.filter((e) => e.type === 'boundaryTimerEvent' && e.attachedToRef).map((e) => [e.id, e.attachedToRef!]));
  const flows = p.flows
    .map((f) => (host.has(f.sourceRef) ? { ...f, sourceRef: host.get(f.sourceRef)!, condition: f.condition || 'lewat batas waktu' } : f))
    .filter((f) => ids.has(f.sourceRef) && ids.has(f.targetRef));
  const out = new Map<string, string[]>();
  for (const f of flows) out.set(f.sourceRef, [...(out.get(f.sourceRef) || []), f.targetRef]);

  // Back edges by depth-first search from the starts (and from anything unreachable).
  const back = new Set<string>();
  const state = new Map<string, 1 | 2>();
  const visit = (id: string) => {
    state.set(id, 1);
    for (const t of out.get(id) || []) {
      if (state.get(t) === 1) back.add(`${id}->${t}`);
      else if (!state.has(t)) visit(t);
    }
    state.set(id, 2);
  };
  const hasIncoming = new Set(flows.map((f) => f.targetRef));
  for (const e of elements) if (e.type === 'startEvent' || !hasIncoming.has(e.id)) if (!state.has(e.id)) visit(e.id);
  for (const e of elements) if (!state.has(e.id)) visit(e.id);

  // Longest path over the forward edges.
  const col = new Map<string, number>(elements.map((e) => [e.id, 0]));
  const forward = flows.filter((f) => !back.has(`${f.sourceRef}->${f.targetRef}`));
  for (let pass = 0; pass < elements.length; pass += 1) {
    let changed = false;
    for (const f of forward) {
      const next = (col.get(f.sourceRef) || 0) + 1;
      if (next > (col.get(f.targetRef) || 0)) {
        col.set(f.targetRef, next);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const stepById = new Map(own.map((s) => [s.elementId, s]));
  const byId = new Map(elements.map((e) => [e.id, e]));
  // Events and gateways often have no position: take the one of a neighbour so they sit in its lane.
  const actorOf = (id: string, seen = new Set<string>()): string => {
    const el = byId.get(id);
    if (el?.actor?.trim()) return el.actor.trim();
    seen.add(id);
    const near = [...flows.filter((f) => f.targetRef === id).map((f) => f.sourceRef), ...flows.filter((f) => f.sourceRef === id).map((f) => f.targetRef)];
    for (const n of near) if (!seen.has(n)) return actorOf(n, seen);
    return 'Tanpa jabatan';
  };
  const kind = (t: string): FlowNode['kind'] =>
    t === 'startEvent' ? 'start' : t === 'endEvent' ? 'end' : t === 'exclusiveGateway' ? 'decision' : t === 'parallelGateway' ? 'parallel' : t === 'intermediateTimerEvent' ? 'timer' : 'task';
  const nodes: FlowNode[] = elements.map((e) => {
    const s = stepById.get(e.id);
    return {
      id: e.id,
      kind: kind(e.type),
      name: e.name || '',
      actor: s?.actor || actorOf(e.id),
      col: col.get(e.id) || 0,
      minutes: s?.sla ? isoToMinutes(s.sla) || 0 : null,
      isApproval: !!s?.isApproval,
    };
  });
  const edges: FlowEdge[] = flows.map((f) => ({ from: f.sourceRef, to: f.targetRef, label: f.condition || undefined, back: back.has(`${f.sourceRef}->${f.targetRef}`) }));
  return { nodes, edges };
}

/** Readable ISO deadline: "P2D" → "2 hari". */
export const slaText = (iso: string | null) => (iso ? formatMinutes(isoToMinutes(iso) || 0) : 'tanpa batas waktu');

/** Guide for one position as Markdown (download or print). */
export function roleGuideMarkdown(actor: string, steps: StepRef[], org = ''): string {
  const mine = steps.filter((s) => norm(s.actor) === norm(actor));
  const bySop = new Map<string, StepRef[]>();
  for (const s of mine) bySop.set(s.sop, [...(bySop.get(s.sop) || []), s]);
  const lines = [`# Panduan jabatan: ${actor}`, '', `${org ? `${org} · ` : ''}${bySop.size} SOP · ${mine.length} langkah · ${mine.filter((s) => s.isApproval).length} persetujuan/keputusan`, ''];
  for (const [sop, list] of Array.from(bySop.entries())) {
    lines.push(`## ${sop}`, '');
    list
      .sort((a, b) => a.order - b.order)
      .forEach((s, i) => {
        lines.push(`${i + 1}. **${s.step}**${s.isApproval ? ' (persetujuan/keputusan)' : ''}`);
        lines.push(`   - Batas waktu: ${slaText(s.sla)}`);
        if (s.from.length) lines.push(`   - Diterima dari: ${s.from.join('; ')}`);
        if (s.forms.length) lines.push(`   - Isian: ${s.forms.join(', ')}`);
        if (s.decides.length) lines.push(`   - Yang diputuskan: ${s.decides.join('; ')}`);
        if (s.to.length) lines.push(`   - Diteruskan ke: ${s.to.join('; ')}`);
      });
    lines.push('');
  }
  lines.push('_Disusun otomatis oleh Flowles dari diagram SOP. Periksa kembali bila SOP berubah._', '');
  return lines.join('\n');
}
