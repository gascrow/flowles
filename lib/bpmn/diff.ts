import type { ProcessElement, SOPProcessExtraction } from '../types/process';
import { toIsoDuration } from './executable';

/**
 * What changed between two versions of a process: elements added, removed or edited (name, position,
 * deadline, type) and flows added or removed. Computed by code, in process terms, so every AI revision
 * can be shown as a short change list and highlighted on the canvas.
 */
export interface DiffItem {
  id: string;
  name: string;
  type: string;
}

export interface ChangedItem extends DiffItem {
  /** Readable changes, e.g. 'pelaksana: Staf → Kepala Seksi'. */
  changes: string[];
}

export interface ProcessDiff {
  added: DiffItem[];
  removed: DiffItem[];
  changed: ChangedItem[];
  /** Ids (in the new version) of flows that are new or now connect differently. */
  flowsAdded: string[];
  /** Ids (in the old version) of flows that no longer exist. */
  flowsRemoved: string[];
}

/** Structural helpers the normalizer adds and renames freely; they are not real content changes. */
const STRUCTURAL = (el: ProcessElement) => /^Gateway_(Join|Split)_/.test(el.id) || /^(Start|End)Event_Auto/.test(el.id);
const norm = (s?: string) => (s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const item = (el: ProcessElement): DiffItem => ({ id: el.id, name: el.name || el.id, type: el.type });

const TYPE_LABEL: Record<string, string> = {
  startEvent: 'awal',
  endEvent: 'akhir',
  userTask: 'tugas',
  serviceTask: 'tugas sistem',
  manualTask: 'tugas manual',
  exclusiveGateway: 'keputusan',
  parallelGateway: 'paralel',
  intermediateTimerEvent: 'timer tunggu',
  boundaryTimerEvent: 'timer batas waktu',
};
export const typeLabel = (t: string) => TYPE_LABEL[t] || t;

export function diffProcess(before: SOPProcessExtraction, after: SOPProcessExtraction): ProcessDiff {
  const oldEls = before.elements.filter((e) => !STRUCTURAL(e));
  const newEls = after.elements.filter((e) => !STRUCTURAL(e));

  // Match by id first, then by type + name (a revision may give an element a new id).
  const match = new Map<string, string>(); // old id → new id
  const newIds = new Set(newEls.map((e) => e.id));
  for (const o of oldEls) if (newIds.has(o.id)) match.set(o.id, o.id);
  const taken = new Set(match.values());
  for (const o of oldEls) {
    if (match.has(o.id)) continue;
    const n = newEls.find((e) => !taken.has(e.id) && e.type === o.type && norm(e.name) && norm(e.name) === norm(o.name));
    if (n) {
      match.set(o.id, n.id);
      taken.add(n.id);
    }
  }
  const matchedNew = new Set(match.values());
  const byNew = new Map(newEls.map((e) => [e.id, e]));

  const changed: ChangedItem[] = [];
  for (const o of oldEls) {
    const nid = match.get(o.id);
    if (!nid) continue;
    const n = byNew.get(nid)!;
    const changes: string[] = [];
    if (norm(o.name) !== norm(n.name)) changes.push(`nama: ${o.name || '-'} → ${n.name || '-'}`);
    if (o.type !== n.type) changes.push(`jenis: ${typeLabel(o.type)} → ${typeLabel(n.type)}`);
    if (norm(o.actor) !== norm(n.actor)) changes.push(`pelaksana: ${o.actor || '-'} → ${n.actor || '-'}`);
    const slaOld = toIsoDuration(o.slaDuration) || '';
    const slaNew = toIsoDuration(n.slaDuration) || '';
    if (slaOld !== slaNew) changes.push(slaOld ? `batas waktu: ${o.slaDuration} → ${n.slaDuration || 'dihapus'}` : `batas waktu ditambahkan: ${n.slaDuration}`);
    const tOld = toIsoDuration(o.timerDuration) || '';
    const tNew = toIsoDuration(n.timerDuration) || '';
    if (tOld !== tNew && (o.type.includes('Timer') || n.type.includes('Timer'))) changes.push(`durasi timer: ${o.timerDuration || '-'} → ${n.timerDuration || '-'}`);
    if (changes.length) changed.push({ ...item(n), changes });
  }

  // Flows are compared by what they connect (in new-version ids) and their branch label.
  const mapOld = (id: string) => match.get(id) || `old:${id}`;
  const key = (src: string, tgt: string, cond?: string) => `${src}→${tgt}|${norm(cond)}`;
  const oldFlowKeys = new Map(before.flows.map((f) => [key(mapOld(f.sourceRef), mapOld(f.targetRef), f.condition), f.id]));
  const newFlowKeys = new Map(after.flows.map((f) => [key(f.sourceRef, f.targetRef, f.condition), f.id]));
  const structuralIds = new Set([...before.elements, ...after.elements].filter(STRUCTURAL).map((e) => e.id));
  const touchesStructure = (src: string, tgt: string) => structuralIds.has(src) || structuralIds.has(tgt);
  const flowsAdded = after.flows.filter((f) => !oldFlowKeys.has(key(f.sourceRef, f.targetRef, f.condition)) && !touchesStructure(f.sourceRef, f.targetRef)).map((f) => f.id);
  const flowsRemoved = before.flows
    .filter((f) => !newFlowKeys.has(key(mapOld(f.sourceRef), mapOld(f.targetRef), f.condition)) && !touchesStructure(f.sourceRef, f.targetRef))
    .map((f) => f.id);

  return {
    added: newEls.filter((e) => !matchedNew.has(e.id)).map(item),
    removed: oldEls.filter((e) => !match.has(e.id)).map(item),
    changed,
    flowsAdded,
    flowsRemoved,
  };
}

export const isEmptyDiff = (d: ProcessDiff) => !d.added.length && !d.removed.length && !d.changed.length && !d.flowsAdded.length && !d.flowsRemoved.length;

/** One line for the log and the chat: "+2 ditambah, ~1 diubah, −1 dihapus, 3 alur berubah". */
export function diffSummary(d: ProcessDiff): string {
  if (isEmptyDiff(d)) return 'tidak ada perubahan pada diagram';
  const parts = [
    d.added.length ? `+${d.added.length} ditambah` : '',
    d.changed.length ? `~${d.changed.length} diubah` : '',
    d.removed.length ? `−${d.removed.length} dihapus` : '',
  ].filter(Boolean);
  const flows = d.flowsAdded.length + d.flowsRemoved.length;
  if (flows && !parts.length) parts.push(`${flows} alur berubah`);
  else if (flows) parts.push(`${flows} alur disambung ulang`);
  return parts.join(', ');
}

const MAX_ITEMS = 40;
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const items = (v: unknown): DiffItem[] =>
  Array.isArray(v)
    ? v
        .filter((x) => x && typeof x.id === 'string')
        .slice(0, MAX_ITEMS)
        .map((x) => ({ id: str(x.id, 120), name: str(x.name) || str(x.id, 120), type: str(x.type, 40) }))
    : [];
const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX_ITEMS * 2).map((x) => x.slice(0, 120)) : []);

/** A diff read back from stored chat history: only well-formed, size-limited fields are kept. */
export function sanitizeDiff(raw: unknown): ProcessDiff | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const changed = Array.isArray(r.changed)
    ? (r.changed as any[])
        .filter((x) => x && typeof x.id === 'string' && Array.isArray(x.changes))
        .slice(0, MAX_ITEMS)
        .map((x) => ({ ...items([x])[0], changes: (x.changes as unknown[]).filter((c) => typeof c === 'string').slice(0, 6).map((c) => (c as string).slice(0, 200)) }))
    : [];
  const d: ProcessDiff = { added: items(r.added), removed: items(r.removed), changed, flowsAdded: ids(r.flowsAdded), flowsRemoved: ids(r.flowsRemoved) };
  return isEmptyDiff(d) ? null : d;
}
