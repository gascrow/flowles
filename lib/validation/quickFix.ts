import type { ProcessElement, SOPProcessExtraction } from '../types/process';
import type { QualityIssue } from './quality';
import { traceProcess, wordsMatch } from '../ai/trace';

/**
 * Standard fixes for quality findings that do not need the AI: each one is a small, predictable change
 * that follows the bpmn.id convention named in the finding. Findings that need understanding of the
 * process (what a step should be called, which branch is missing) go to the AI or to the user instead.
 */
export interface QuickFix {
  /** What the button says, e.g. 'Ubah menjadi "Berkas lengkap?"'. */
  label: string;
  apply: (p: SOPProcessExtraction) => SOPProcessExtraction;
}

/** Findings whose fix is a new name the user can type (shown with an input). */
export const RENAME_RULES = new Set([
  'gateway-question-label',
  'task-name-without-actor',
  'task-name-verb-object',
  'event-name-descriptive',
  'event-name-noun-passive',
  'label-required',
]);

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

export function renameElement(p: SOPProcessExtraction, id: string, name: string): SOPProcessExtraction {
  return { ...p, elements: p.elements.map((e) => (e.id === id ? { ...e, name: clean(name) } : e)) };
}

/** Indonesian active verbs to their imperative task form: "mengajukan" → "Ajukan", "memeriksa" → "Periksa". */
/** Roots that drop their "k" after "meng-" (mengirim → kirim). */
const K_ROOTS = new Set(['kirim', 'kirimkan', 'kumpulkan', 'kembalikan', 'konfirmasi', 'koreksi', 'kelola', 'kaji', 'kaji ulang', 'klarifikasi', 'koordinasikan']);

function imperative(word: string): string {
  const w = word.toLowerCase();
  const m = w.match(/^meng([aiueo].+)$/);
  if (m && K_ROOTS.has(`k${m[1]}`)) return cap(`k${m[1]}`);
  const rules: Array<[RegExp, string]> = [
    [/^meng([aiueo].+)$/, '$1'],
    [/^meng(.+)$/, '$1'],
    [/^meny([aiueo].+)$/, 's$1'],
    [/^mem([aiueo].+)$/, 'p$1'],
    [/^mem(.+)$/, '$1'],
    [/^men([aiueo].+)$/, 't$1'],
    [/^men(.+)$/, '$1'],
    [/^me(.+)$/, '$1'],
  ];
  for (const [re, to] of rules) if (re.test(w)) return cap(w.replace(re, to));
  return cap(w);
}

/** Suggested name for a task that starts with its actor: "Staf mengajukan permintaan" → "Ajukan Permintaan". */
export function nameWithoutActor(name: string, actor?: string): string | null {
  const a = (actor || '').trim().toLowerCase();
  if (!a || !name.toLowerCase().startsWith(`${a} `)) return null;
  const rest = clean(name.slice(a.length));
  const words = rest.split(' ');
  if (words.length < 2) return null;
  return [imperative(words[0]), ...words.slice(1).map(cap)].join(' ');
}

/** Suggested question for a decision: "Cek kelengkapan berkas" → "Kelengkapan berkas?". */
export function asQuestion(name: string): string | null {
  const n = clean(name).replace(/[.?!]+$/, '');
  if (!n || /^(gateway\s*\d*|exclusive gateway|keputusan|kondisi|cek|decision|xor|pilihan)$/i.test(n)) return null;
  const stripped = n.replace(/^(cek|periksa|apakah|keputusan|verifikasi)\s+/i, '');
  return `${cap(stripped || n)}?`;
}

const STOP = new Set(['yang', 'dan', 'atau', 'dengan', 'untuk', 'dari', 'pada', 'oleh', 'ke', 'di', 'jika', 'bila', 'tidak', 'akan', 'sudah', 'jawaban', 'klarifikasi']);
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
/**
 * How many distinctive words of an element's name appear (affix-aware) in a sentence. Words found in
 * most sentences of this SOP ("alat tulis" in an SOP about stationery) say nothing and are ignored.
 */
const overlap = (name: string, sentence: string, common: Set<string>) => {
  const sw = words(sentence);
  return words(name).filter((w) => !common.has(w) && sw.some((x) => wordsMatch(w, x))).length;
};
function commonWords(p: SOPProcessExtraction): Set<string> {
  const steps = traceProcess(p, p.sopNarrative || '')
    .sentences.filter((s) => s.isStep && !NOTE.test(s.text))
    .map((s) => words(s.text));
  const out = new Set<string>();
  if (steps.length < 3) return out;
  const all = new Set(steps.flat());
  for (const w of Array.from(all)) {
    const n = steps.filter((ws) => ws.some((x) => wordsMatch(w, x))).length;
    if (n / steps.length > 0.4) out.add(w);
  }
  return out;
}
/** Note lines written by revisions, not process steps. */
const NOTE = /^(klarifikasi|jawaban|perubahan)\s*:/i;
/**
 * Extra evidence that an element describes a sentence: the sentence names the element's position and
 * the element's main verb ("Mengarsipkan …" ↔ "… mengarsipkan …").
 */
const roleAndVerb = (e: ProcessElement, sentence: string) => {
  const actor = (e.actor || '').trim().toLowerCase();
  const verb = words(e.name || '')[0];
  return Boolean(actor && verb && sentence.toLowerCase().includes(actor) && words(sentence).some((w) => wordsMatch(verb, w)));
};
const linkable = (e: ProcessElement) => e.type.endsWith('Task') || e.type === 'exclusiveGateway' || e.type.endsWith('Event');
const link = (x: SOPProcessExtraction, id: string, sentence: string): SOPProcessExtraction => ({
  ...x,
  elements: x.elements.map((e) => (e.id === id ? { ...e, sourceText: sentence } : e)),
});

export function quickFixFor(p: SOPProcessExtraction, issue: QualityIssue): QuickFix | null {
  const el: ProcessElement | undefined = issue.elementId ? p.elements.find((e) => e.id === issue.elementId) : undefined;
  switch (issue.rule) {
    case 'gateway-question-label': {
      const q = el?.name ? asQuestion(el.name) : null;
      return el && q && q !== el.name ? { label: `Ubah menjadi "${q}"`, apply: (x) => renameElement(x, el.id, q) } : null;
    }
    case 'task-name-without-actor': {
      const actors = Array.from(new Set(p.elements.map((e) => e.actor).filter((a): a is string => Boolean(a))));
      const actor = el?.actor && el.name?.toLowerCase().startsWith(`${el.actor.toLowerCase()} `) ? el.actor : actors.find((a) => el?.name?.toLowerCase().startsWith(`${a.toLowerCase()} `));
      const n = el?.name ? nameWithoutActor(el.name, actor) : null;
      return el && n ? { label: `Ubah menjadi "${n}"`, apply: (x) => renameElement(x, el.id, n) } : null;
    }
    case 'xor-gateway-has-condition': {
      if (!el) return null;
      const out = p.flows.filter((f) => f.sourceRef === el.id);
      if (out.length !== 2) return null;
      const def = out.find((f) => f.isDefault) || out[1];
      const other = out.find((f) => f !== def)!;
      return {
        label: 'Beri label cabang "Ya" dan "Tidak"',
        apply: (x) => ({
          ...x,
          flows: x.flows.map((f) =>
            f.id === other.id ? { ...f, condition: f.condition?.trim() && !/^(opsi|cabang|jalur)\s*\d+$/i.test(f.condition) ? f.condition : 'Ya', expression: undefined } : f.id === def.id ? { ...f, condition: f.condition?.trim() || 'Tidak', isDefault: true } : f
          ),
        }),
      };
    }
    case 'xor-single-default': {
      if (!el) return null;
      return {
        label: 'Sisakan satu jalur default',
        apply: (x) => {
          let kept = false;
          return {
            ...x,
            flows: x.flows.map((f) => {
              if (f.sourceRef !== el.id || !f.isDefault) return f;
              if (!kept) {
                kept = true;
                return f;
              }
              return { ...f, isDefault: false };
            }),
          };
        },
      };
    }
    case 'boundary-event-has-outgoing': {
      if (!el) return null;
      const reminderId = `Task_Pengingat_${el.id}`;
      const endId = `End_Pengingat_${el.id}`;
      return {
        label: 'Tambahkan langkah pengingat setelah timer',
        apply: (x) => ({
          ...x,
          elements: [
            ...x.elements,
            { id: reminderId, type: 'serviceTask', name: 'Kirim pengingat batas waktu', actor: el.actor, sourceText: el.sourceText },
            { id: endId, type: 'endEvent', name: 'Pengingat terkirim', actor: el.actor, sourceText: el.sourceText },
          ],
          flows: [...x.flows, { id: `Flow_${reminderId}`, sourceRef: el.id, targetRef: reminderId }, { id: `Flow_${endId}`, sourceRef: reminderId, targetRef: endId }],
        }),
      };
    }
    case 'sop-sentence-not-modeled': {
      // The step may already be drawn but not linked to its sentence (e.g. "Revisi Permohonan" for
      // "Staf merevisi permohonan ulang"): link it instead of adding a duplicate.
      const sentence = issue.sentence;
      if (!sentence) return null;
      const trace = traceProcess(p, p.sopNarrative || '');
      const common = commonWords(p);
      const best = p.elements
        // Unlinked elements, or elements that only quote a note line (a clarification answer or a change
        // record) after a revision replaced their original quote.
        .filter((e) => {
          if (!linkable(e) || !e.name) return false;
          const idx = trace.elementSentence[e.id];
          return idx == null || NOTE.test(trace.sentences[idx]?.text || '');
        })
        .map((e) => ({ e, score: overlap(e.name, sentence, common) + (roleAndVerb(e, sentence) ? 1 : 0) }))
        .filter((x) => x.score >= 2 || (x.score >= 1 && words(x.e.name).filter((w) => !common.has(w)).length === 1))
        .sort((a, b) => b.score - a.score)[0];
      return best ? { label: `Hubungkan ke langkah "${best.e.name}"`, apply: (x) => link(x, best.e.id, sentence) } : null;
    }
    case 'element-not-in-sop': {
      // The opposite: an element the AI seemed to assume, while an SOP sentence describes it.
      if (!el?.name) return null;
      const trace = traceProcess(p, p.sopNarrative || '');
      const common = commonWords(p);
      const distinct = words(el.name).filter((w) => !common.has(w)).length;
      const best = trace.sentences
        .filter((s) => s.isStep && !s.elementIds.length)
        .map((s) => ({ s, score: overlap(el.name, s.text, common) + (roleAndVerb(el, s.text) ? 1 : 0) }))
        .filter((x) => x.score >= 2 || (x.score >= 1 && distinct === 1))
        .sort((a, b) => b.score - a.score)[0];
      return best ? { label: `Hubungkan ke kalimat SOP "${best.s.text.slice(0, 60)}${best.s.text.length > 60 ? '…' : ''}"`, apply: (x) => link(x, el.id, best.s.text) } : null;
    }
    default:
      return null;
  }
}
