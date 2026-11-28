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
}

export interface Conflict {
  actor: string;
  step: string;
  entries: Array<{ sopId: string; sop: string; step: string; sla: string | null }>;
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
  sops: Array<{ sopId: string; sop: string; step: string }>;
}

export interface Portfolio {
  sops: number;
  actors: number;
  steps: StepRef[];
  conflicts: Conflict[];
  workload: Workload[];
  similar: SimilarGroup[];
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
    .map((g) => ({ actor: g[0].actor, step: g[0].step, entries: g.map((s) => ({ sopId: s.sopId, sop: s.sop, step: s.step, sla: s.sla })) }));
  const similar: SimilarGroup[] = multi
    .map((g) => ({ actor: g[0].actor, step: g[0].step, sops: g.map((s) => ({ sopId: s.sopId, sop: s.sop, step: s.step })) }))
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

  return { sops: sops.length, actors: workload.length, steps, conflicts, workload, similar };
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
