import type { ProcessElement, ProcessFlow, SOPProcessExtraction } from '../types/process';
import { toIsoDuration } from '../bpmn/executable';
import { formatMinutes, isoToMinutes } from '../validation/approvals';

/**
 * Narrated walk-through of a process, the way the engine would run it: a token moves from the start
 * event, the user picks the answer at each decision, parallel branches run one after another and wait at
 * their join. Every sentence is built by code from the diagram (position, action, deadline, SOP quote),
 * so the narration is instant, works on-premise and never invents anything; the AI is only used when
 * the user asks a question about a step.
 */

export interface SimRun {
  /** Elements waiting to run, in order (a parallel split adds several). The first one is the current step. */
  queue: string[];
  /** Elements already passed, in order. */
  visited: string[];
  /** Flows already taken. */
  flows: string[];
  /** Arrivals per parallel join, so it continues only when all branches are in. */
  joins: Record<string, number>;
  done: boolean;
}

export interface Choice {
  flowId: string;
  label: string;
  target: string;
  /** Engine expression of the branch, e.g. ${sisaCuti == 'cukup'}; empty for the default branch. */
  expression: string;
  isDefault: boolean;
}

export interface Narration {
  /** Short heading: the step name. */
  title: string;
  /** Who does it (or "Sistem"). */
  who: string;
  /** The narrated sentences. */
  text: string;
  /** The SOP sentence the step comes from. */
  quote?: string;
  /** Small facts shown as chips: deadline, type, form field. */
  facts: string[];
}

const byId = (p: SOPProcessExtraction) => new Map(p.elements.map((e) => [e.id, e]));
const outFlows = (p: SOPProcessExtraction, id: string) => p.flows.filter((f) => f.sourceRef === id);
const inFlows = (p: SOPProcessExtraction, id: string) => p.flows.filter((f) => f.targetRef === id);
const timerOf = (p: SOPProcessExtraction, taskId: string) => p.elements.find((b) => b.type === 'boundaryTimerEvent' && b.attachedToRef === taskId);
const lower1 = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

export function startRun(p: SOPProcessExtraction): SimRun {
  const start = p.elements.find((e) => e.type === 'startEvent') || p.elements[0];
  return { queue: start ? [start.id] : [], visited: [], flows: [], joins: {}, done: !start };
}

export const currentStep = (run: SimRun): string | null => (run.done ? null : run.queue[0] || null);

/** The answers to pick from when the current step is a decision with several branches. */
export function choicesAt(p: SOPProcessExtraction, run: SimRun): Choice[] {
  const id = currentStep(run);
  const el = id ? byId(p).get(id) : undefined;
  if (!el || el.type !== 'exclusiveGateway') return [];
  const out = outFlows(p, el.id);
  if (out.length < 2) return [];
  return out.map((f, i) => ({
    flowId: f.id,
    label: f.condition || (f.isDefault ? 'Lainnya' : `Cabang ${i + 1}`),
    target: f.targetRef,
    expression: f.isDefault ? '' : f.expression || '',
    isDefault: Boolean(f.isDefault),
  }));
}

/** Move the token one step. At a decision, `flowId` is the chosen branch. */
export function advance(p: SOPProcessExtraction, run: SimRun, flowId?: string): SimRun {
  const id = currentStep(run);
  if (!id) return run;
  const els = byId(p);
  const el = els.get(id);
  const rest = run.queue.slice(1);
  const visited = [...run.visited, id];
  let out: ProcessFlow[] = outFlows(p, id);

  if (el?.type === 'exclusiveGateway' && out.length > 1) {
    const chosen = out.find((f) => f.id === flowId) || out.find((f) => !f.isDefault) || out[0];
    out = [chosen];
  } else if (el?.type !== 'parallelGateway') {
    out = out.slice(0, 1);
  }

  const joins = { ...run.joins };
  const queue = [...rest];
  for (const f of out) {
    const target = els.get(f.targetRef);
    if (!target) continue;
    // A parallel join waits until every incoming branch has arrived.
    if (target.type === 'parallelGateway' && inFlows(p, target.id).length > 1) {
      joins[target.id] = (joins[target.id] || 0) + 1;
      if (joins[target.id] < inFlows(p, target.id).length) continue;
    }
    queue.push(target.id);
  }
  const flows = [...run.flows, ...out.map((f) => f.id)];
  // Finished when nothing is left to run (end events have no outgoing flow).
  const done = queue.length === 0;
  return { queue, visited, flows, joins, done };
}

export function narrate(p: SOPProcessExtraction, elementId: string): Narration {
  const el = byId(p).get(elementId);
  if (!el) return { title: elementId, who: '', text: '', facts: [] };
  const name = el.name || el.id;
  const who = el.actor?.trim() || (el.type === 'serviceTask' ? 'Sistem' : '');
  const facts: string[] = [];
  const parts: string[] = [];
  const out = outFlows(p, el.id);

  switch (el.type) {
    case 'startEvent':
      parts.push(`Proses "${p.processName || 'SOP'}" dimulai: ${lower1(name)}.`);
      if (who) parts.push(`Pemicunya ada di ${who}.`);
      break;
    case 'userTask':
    case 'manualTask': {
      parts.push(`${who || 'Petugas'} mengerjakan langkah "${name}".`);
      if (el.type === 'userTask') parts.push(`Tugas ini muncul di task inbox ${who || 'pelaksana'} di AlurKerja.`);
      const decision = el.formFields?.find((f) => f.type === 'enum');
      if (decision) {
        parts.push(`Di form tugas, ${who || 'pelaksana'} mengisi "${decision.label}" (${(decision.options || []).map((o) => o.label).join(' / ')}); jawaban ini menentukan cabang berikutnya.`);
        facts.push(`Form: ${decision.label}`);
      }
      const sla = toIsoDuration(el.slaDuration);
      const timer = timerOf(p, el.id);
      if (sla || timer) {
        const d = el.slaDuration || timer?.timerDuration || '';
        parts.push(`Batas waktunya ${d}.${timer ? ` Bila terlewat, timer mengirim pengingat${timer.interrupting ? ' dan tugas dihentikan' : ' sementara tugas tetap menunggu'}.` : ''}`);
        facts.push(`SLA ${d}`);
      } else if (el.type === 'userTask') {
        parts.push('Langkah ini belum punya batas waktu, jadi bisa menunggu tanpa kepastian.');
        facts.push('Tanpa SLA');
      }
      break;
    }
    case 'serviceTask':
      parts.push(`Sistem menjalankan "${name}" secara otomatis, tanpa menunggu orang.`);
      facts.push('Otomatis');
      break;
    case 'exclusiveGateway':
      if (out.length > 1) {
        parts.push(`Titik keputusan: ${name.endsWith('?') ? name : `${name}?`} Hanya satu cabang yang dijalankan.`);
        parts.push('Pilih jawabannya untuk melanjutkan simulasi.');
        facts.push(`${out.length} cabang`);
      } else {
        parts.push('Cabang-cabang sebelumnya bertemu kembali di sini.');
      }
      break;
    case 'parallelGateway':
      if (out.length > 1) {
        const names = out.map((f) => byId(p).get(f.targetRef)?.name).filter(Boolean);
        parts.push(`Alur bercabang paralel: ${names.map((n) => `"${n}"`).join(' dan ')} berjalan bersamaan.`);
      } else {
        parts.push('Menunggu semua cabang paralel selesai sebelum lanjut.');
      }
      break;
    case 'intermediateTimerEvent': {
      const d = el.timerDuration || el.slaDuration || '';
      parts.push(`Proses menunggu ${d || 'waktu yang ditentukan'} sebelum lanjut.`);
      if (d) facts.push(`Tunggu ${d}`);
      break;
    }
    case 'endEvent':
      parts.push(`Proses selesai: ${lower1(name)}.`);
      break;
    default:
      parts.push(name);
  }
  return { title: name, who, text: parts.join(' '), quote: el.sourceText?.trim() || undefined, facts };
}

export interface RunSummary {
  steps: number;
  positions: string[];
  /** Sum of the deadlines on the path taken (minutes) and the steps on it without one. */
  minutes: number;
  withoutSla: number;
  text: string;
}

export function summarizeRun(p: SOPProcessExtraction, run: SimRun): RunSummary {
  const els = byId(p);
  const path = run.visited.map((id) => els.get(id)).filter((e): e is ProcessElement => Boolean(e));
  const work = path.filter((e) => e.type === 'userTask' || e.type === 'manualTask' || e.type === 'serviceTask');
  const positions = Array.from(new Set(work.map((e) => e.actor?.trim()).filter((a): a is string => Boolean(a))));
  let minutes = 0;
  let withoutSla = 0;
  for (const e of path) {
    if (e.type === 'intermediateTimerEvent') minutes += isoToMinutes(toIsoDuration(e.timerDuration)) || 0;
    if (e.type !== 'userTask' && e.type !== 'manualTask') continue;
    const iso = toIsoDuration(e.slaDuration) || toIsoDuration(timerOf(p, e.id)?.timerDuration);
    if (iso) minutes += isoToMinutes(iso) || 0;
    else withoutSla++;
  }
  const time = minutes ? `${withoutSla ? 'minimal ' : ''}${formatMinutes(minutes)}` : 'belum bisa dihitung';
  return {
    steps: work.length,
    positions,
    minutes,
    withoutSla,
    text: `Jalur ini melewati ${work.length} langkah oleh ${positions.length} jabatan. Waktu maksimum jalur ini ${time}${withoutSla ? ` (${withoutSla} langkah tanpa SLA)` : ''}.`,
  };
}
