import type { ProcessElement, SOPProcessExtraction } from '../types/process';
import { toIsoDuration } from '../bpmn/executable';

/**
 * Approval and SLA analysis ("approval berlapis, tanpa kepastian SLA"). Computed by code from the
 * process model, so the numbers are exact and repeatable:
 * - which steps are approvals or decisions, and who makes them;
 * - how many approval layers the longest path has, across how many positions;
 * - which approvals have no deadline (SLA);
 * - the maximum duration of the process if every step uses its full SLA (critical path).
 */

export interface ApprovalStep {
  id: string;
  name: string;
  actor: string;
  /** ISO 8601 deadline, from the task's SLA or a timer attached to it. */
  sla: string | null;
}

export interface ApprovalAnalysis {
  approvals: ApprovalStep[];
  /** Approvals on the path with the most approvals, in order. */
  layerPath: ApprovalStep[];
  /** Distinct positions on that path. */
  layerActors: string[];
  withoutSla: ApprovalStep[];
  /** All user tasks without a deadline (approvals included). */
  tasksWithoutSla: number;
  /** User tasks without a deadline that are not approvals (a regulation may still give them one). */
  otherWithoutSla: ApprovalStep[];
  /** Maximum duration (minutes) along the slowest start-to-end path, counting only steps with a deadline. */
  maxMinutes: number;
  /** Steps on that slowest path without a deadline: when > 0 the real maximum is unknown (at least maxMinutes). */
  maxPathUnknown: number;
}

/** Task names that mean approving or signing, even when no gateway follows. */
const APPROVAL_NAME = /\b(setujui|menyetujui|persetujuan|sahkan|mengesahkan|pengesahan|tanda\s*tangan|tandatangani|otorisasi|approve|approval|acc|putuskan|memutuskan|tetapkan|menetapkan|disposisi)\b/i;

/** "P1D" → minutes. Days are counted as days (a "hari kerja" is a day here). */
export function isoToMinutes(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const m = iso.match(/^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const [, y, mo, w, d, h, mi, s] = m.map((v) => (v ? parseInt(v, 10) : 0)) as number[];
  return (((y * 365 + mo * 30 + w * 7 + d) * 24 + h) * 60 + mi + Math.round(s / 60));
}

/** Readable duration: "1 hari 4 jam", "30 menit". */
export function formatMinutes(min: number): string {
  if (min <= 0) return '0 menit';
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  const parts = [d ? `${d} hari` : '', h ? `${h} jam` : '', m && !d ? `${m} menit` : ''].filter(Boolean);
  return parts.join(' ') || '0 menit';
}

export function analyzeApprovals(process: SOPProcessExtraction): ApprovalAnalysis {
  const elements = process.elements;
  const flows = process.flows;
  const byId = new Map(elements.map((e) => [e.id, e]));
  const out = (id: string) => flows.filter((f) => f.sourceRef === id).map((f) => f.targetRef);
  const inc = (id: string) => flows.filter((f) => f.targetRef === id).map((f) => f.sourceRef);

  // Deadline of a task: its own SLA, or a timer attached to it.
  const slaOf = (el: ProcessElement): string | null => {
    const own = toIsoDuration(el.slaDuration);
    if (own) return own;
    const timer = elements.find((b) => b.type === 'boundaryTimerEvent' && b.attachedToRef === el.id);
    return timer ? toIsoDuration(timer.timerDuration || timer.slaDuration) : null;
  };

  // A user task decides when an exclusive gateway follows it (directly or over pass-through nodes).
  const decides = (id: string): boolean => {
    const seen = new Set<string>();
    let next = out(id);
    while (next.length === 1 && !seen.has(next[0])) {
      const el = byId.get(next[0]);
      if (!el) return false;
      if (el.type === 'exclusiveGateway') return out(el.id).length >= 2;
      if (el.type !== 'intermediateTimerEvent') return false;
      seen.add(el.id);
      next = out(el.id);
    }
    return false;
  };

  const step = (el: ProcessElement): ApprovalStep => ({ id: el.id, name: el.name || el.id, actor: (el.actor || '').trim(), sla: slaOf(el) });
  const approvalIds = new Set(
    elements.filter((e) => e.type === 'userTask' && (decides(e.id) || APPROVAL_NAME.test(e.name || ''))).map((e) => e.id)
  );
  const approvals = elements.filter((e) => approvalIds.has(e.id)).map(step);

  // Longest paths over the flow graph without its back edges (revision loops would make it infinite).
  const starts = elements.filter((e) => e.type === 'startEvent').map((e) => e.id);
  const order: string[] = [];
  const state = new Map<string, 1 | 2>();
  const forward = new Map<string, string[]>();
  const visit = (id: string) => {
    state.set(id, 1);
    const next: string[] = [];
    for (const t of out(id)) {
      if (state.get(t) === 1) continue; // back edge
      next.push(t);
      if (!state.has(t)) visit(t);
    }
    forward.set(id, next);
    state.set(id, 2);
    order.push(id);
  };
  for (const s of starts) if (!state.has(s)) visit(s);
  order.reverse(); // topological order from the starts

  type Best = { minutes: number; unknown: number; layers: string[] };
  const durationOf = (id: string): { minutes: number; unknown: number } => {
    const el = byId.get(id);
    if (!el) return { minutes: 0, unknown: 0 };
    if (el.type === 'intermediateTimerEvent') return { minutes: isoToMinutes(toIsoDuration(el.timerDuration || el.slaDuration)) || 0, unknown: 0 };
    if (el.type !== 'userTask' && el.type !== 'manualTask') return { minutes: 0, unknown: 0 };
    const min = isoToMinutes(slaOf(el));
    return min === null ? { minutes: 0, unknown: 1 } : { minutes: min, unknown: 0 };
  };
  const slowest = new Map<string, Best>();
  const mostLayers = new Map<string, string[]>();
  for (const id of order) {
    const preds = inc(id).filter((p) => (forward.get(p) || []).includes(id));
    const d = durationOf(id);
    let bestSlow: Best = { minutes: 0, unknown: 0, layers: [] };
    let bestLayers: string[] = [];
    for (const p of preds) {
      const s = slowest.get(p);
      if (s && (s.minutes > bestSlow.minutes || (s.minutes === bestSlow.minutes && s.unknown > bestSlow.unknown))) bestSlow = s;
      const l = mostLayers.get(p) || [];
      if (l.length > bestLayers.length) bestLayers = l;
    }
    slowest.set(id, { minutes: bestSlow.minutes + d.minutes, unknown: bestSlow.unknown + d.unknown, layers: [] });
    mostLayers.set(id, approvalIds.has(id) ? [...bestLayers, id] : bestLayers);
  }
  const ends = order.filter((id) => byId.get(id)?.type === 'endEvent');
  const finals = ends.length ? ends : order;
  let maxMinutes = 0;
  let maxPathUnknown = 0;
  let layerIds: string[] = [];
  for (const id of finals) {
    const s = slowest.get(id);
    if (s && (s.minutes > maxMinutes || (s.minutes === maxMinutes && s.unknown > maxPathUnknown))) {
      maxMinutes = s.minutes;
      maxPathUnknown = s.unknown;
    }
    const l = mostLayers.get(id) || [];
    if (l.length > layerIds.length) layerIds = l;
  }
  const layerPath = layerIds.map((id) => step(byId.get(id)!));

  return {
    approvals,
    layerPath,
    layerActors: Array.from(new Set(layerPath.map((a) => a.actor).filter(Boolean))),
    withoutSla: approvals.filter((a) => !a.sla),
    tasksWithoutSla: elements.filter((e) => e.type === 'userTask' && !slaOf(e)).length,
    otherWithoutSla: elements.filter((e) => e.type === 'userTask' && !approvalIds.has(e.id) && !slaOf(e)).map(step),
    maxMinutes,
    maxPathUnknown,
  };
}

/** One line for the process log. */
export function approvalSummary(a: ApprovalAnalysis): string {
  if (!a.approvals.length) return 'tidak ada langkah persetujuan';
  const layers = `${a.layerPath.length} lapis persetujuan${a.layerActors.length ? ` (${a.layerActors.length} jabatan)` : ''}`;
  const missing = a.withoutSla.length ? `${a.withoutSla.length} dari ${a.approvals.length} persetujuan tanpa SLA` : 'semua persetujuan punya SLA';
  const total =
    a.maxMinutes === 0 && a.maxPathUnknown > 0
      ? 'waktu maksimum tidak bisa dihitung'
      : `waktu maksimum ${a.maxPathUnknown ? 'minimal ' : ''}${formatMinutes(a.maxMinutes)}`;
  return `${layers}, ${missing}, ${total}`;
}

/** SOP line recorded when a deadline is set, so the new timer stays traceable to the SOP. */
export function slaLine(step: { name: string; actor?: string }, duration: string, source?: { locator?: string; title?: string }): string {
  const who = step.actor?.trim() ? ` oleh ${step.actor.trim()}` : '';
  const basis = source?.title ? ` (${[source.locator, source.title].filter(Boolean).join(' ')})` : ' (ditetapkan pemilik proses)';
  return `Batas waktu: Langkah "${step.name.trim()}"${who} paling lama ${duration.trim()}${basis}.`;
}

/**
 * Give a task a deadline: its SLA, plus a non-interrupting timer that sends a reminder when the deadline
 * passes (the task itself keeps waiting for the approver). Returns null when the task does not exist or
 * the duration cannot be read.
 */
export function applySla(process: SOPProcessExtraction, taskId: string, duration: string, line: string): SOPProcessExtraction | null {
  const task = process.elements.find((e) => e.id === taskId);
  const iso = toIsoDuration(duration);
  if (!task || !iso) return null;
  const used = new Set([...process.elements.map((e) => e.id), ...process.flows.map((f) => f.id)]);
  const newId = (base: string) => {
    let id = base;
    for (let i = 2; used.has(id); i++) id = `${base}_${i}`;
    used.add(id);
    return id;
  };
  const existing = process.elements.find((b) => b.type === 'boundaryTimerEvent' && b.attachedToRef === taskId);
  if (existing) {
    // Already has a timer: only its deadline changes.
    return {
      ...process,
      sopNarrative: process.sopNarrative ? `${process.sopNarrative.trimEnd()}\n${line}` : process.sopNarrative,
      elements: process.elements.map((e) =>
        e.id === taskId ? { ...e, slaDuration: duration } : e.id === existing.id ? { ...e, timerDuration: iso, sourceText: line } : e
      ),
    };
  }
  const timerId = newId(`Timer_SLA_${taskId}`);
  const reminderId = newId(`Task_Pengingat_${taskId}`);
  const endId = newId(`End_Pengingat_${taskId}`);
  const actor = task.actor?.trim();
  const added: ProcessElement[] = [
    {
      id: timerId,
      type: 'boundaryTimerEvent',
      name: `Batas waktu ${duration.trim()} terlewati`,
      attachedToRef: taskId,
      interrupting: false,
      timerDuration: iso,
      actor: task.actor,
      sourceText: line,
    },
    { id: reminderId, type: 'serviceTask', name: actor ? `Kirim pengingat ke ${actor}` : 'Kirim pengingat batas waktu', actor: task.actor, sourceText: line },
    { id: endId, type: 'endEvent', name: 'Pengingat terkirim', actor: task.actor, sourceText: line },
  ];
  return {
    ...process,
    sopNarrative: process.sopNarrative ? `${process.sopNarrative.trimEnd()}\n${line}` : process.sopNarrative,
    elements: [...process.elements.map((e) => (e.id === taskId ? { ...e, slaDuration: duration } : e)), ...added],
    flows: [
      ...process.flows,
      { id: newId(`Flow_${timerId}`), sourceRef: timerId, targetRef: reminderId },
      { id: newId(`Flow_${reminderId}`), sourceRef: reminderId, targetRef: endId },
    ],
  };
}

/**
 * Set a step's deadline to the one other SOPs use for the same step (Peta SOP "Samakan batas waktu").
 * Changes the SLA and an existing reminder timer only: no new timer is added, so the diagram's shape
 * stays as it was. The change is written into the SOP text, so it stays traceable.
 */
export function harmonizeSla(process: SOPProcessExtraction, taskId: string, duration: string, line: string): SOPProcessExtraction | null {
  const task = process.elements.find((e) => e.id === taskId);
  const iso = toIsoDuration(duration);
  if (!task || !iso) return null;
  const timer = process.elements.find((b) => b.type === 'boundaryTimerEvent' && b.attachedToRef === taskId);
  return {
    ...process,
    sopNarrative: process.sopNarrative ? `${process.sopNarrative.trimEnd()}\n${line}` : line,
    elements: process.elements.map((e) =>
      e.id === taskId ? { ...e, slaDuration: duration } : timer && e.id === timer.id ? { ...e, timerDuration: iso, name: `Batas waktu ${duration.trim()} terlewati` } : e
    ),
  };
}
