import { wordsMatch } from '../ai/trace';
import { toIsoDuration } from '../bpmn/executable';
import { chunkDocument, type ReferenceDoc } from './retrieve';
import { legalTitle } from './legal';

/**
 * Deadlines from the user's reference library: for a step without an SLA, find the sentence in an
 * uploaded regulation that gives that step (same position, same action) a deadline, e.g. "Kepala
 * Subbagian Umum memeriksa sisa cuti paling lama 1 (satu) hari kerja." Found by code, not by the AI,
 * and always returned with the exact quote and its article so the user can check it.
 */
export interface SlaSuggestion {
  elementId: string;
  /** Deadline as written, without the number in words: "1 hari kerja". */
  duration: string;
  iso: string;
  quote: string;
  locator: string;
  /** Formal title of the regulation when it can be read, else the document title. */
  source: string;
}

const DEADLINE =
  /\b(?:paling\s+lama|paling\s+lambat|selambat-lambatnya|dalam\s+jangka\s+waktu|dalam\s+waktu|maksimal|maksimum)\s+(\d+)\s*(?:\([^)]{1,30}\)\s*)?(menit|jam|hari\s+kerja|hari|minggu|pekan|bulan)\b/i;

const STOP = new Set(['yang', 'dan', 'atau', 'dengan', 'untuk', 'dari', 'pada', 'oleh', 'ke', 'di', 'dalam', 'paling', 'lama', 'lambat', 'hari', 'kerja', 'jam', 'menit', 'setelah', 'sebelum']);
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

export function findSlaInReferences(step: { id: string; name: string; actor?: string }, docs: ReferenceDoc[]): SlaSuggestion | null {
  const actor = norm(step.actor || '');
  const nameWords = words(step.name);
  let best: (SlaSuggestion & { score: number }) | null = null;
  for (const doc of docs) {
    const source = legalTitle(doc) || doc.title;
    for (const chunk of chunkDocument(doc)) {
      // Headings ("Pasal 5", "BAB II ...") end where the article text starts, so each sentence begins
      // with its subject; wrapped lines inside a sentence are joined again.
      const joined = chunk.text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => (/^(pasal\s+\d+[a-z]?|bab\s+[ivxlc\d]+|bagian\s+\w+)\b/i.test(l) || (l === l.toUpperCase() && /[A-Z]/.test(l)) ? `${l.replace(/[.:]$/, '')}.` : l))
        .join(' ');
      const sentences = joined.split(/(?<=[.;])\s+(?=[A-Z(])/);
      for (const sentence of sentences) {
        const m = sentence.match(DEADLINE);
        if (!m) continue;
        // "paling lambat 3 hari kerja sebelum tanggal cuti" is advance notice, not a processing deadline.
        if (/^\s*sebelum\b/i.test(sentence.slice((m.index || 0) + m[0].length))) continue;
        // The deadline must belong to this step. A step with a position needs that position named in the
        // sentence ("... setelah disetujui" in another position's article is not this approver's deadline).
        // Without a position, the sentence must describe the same action (two words of the step name).
        const hasActor = actor.trim().length > 0;
        // The position must be the subject (it does the step), not an object ("... kepada Pegawai"):
        // the sentence, or its main clause after "Jika ..., ", starts with the position.
        const clauses = [sentence, sentence.includes(',') ? sentence.slice(sentence.indexOf(',') + 1) : ''];
        const actorHit = hasActor && clauses.some((c) => c && norm(c).trimStart().startsWith(actor.trim()));
        const sentenceWords = words(sentence.slice(0, m.index));
        const nameHits = nameWords.filter((w) => sentenceWords.some((s) => wordsMatch(w, s))).length;
        if (hasActor ? !actorHit || nameHits === 0 : nameHits < 2) continue;
        const score = (actorHit ? 3 : 0) + nameHits;
        const duration = `${m[1]} ${m[2].replace(/\s+/g, ' ').toLowerCase()}`;
        const iso = toIsoDuration(duration);
        if (!iso) continue;
        if (!best || score > best.score) {
          best = { elementId: step.id, duration, iso, quote: sentence.trim(), locator: chunk.locator, source, score };
        }
      }
    }
  }
  if (!best) return null;
  const { score: _score, ...suggestion } = best;
  return suggestion;
}
