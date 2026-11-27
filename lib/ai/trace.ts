import type { ProcessElement, SOPProcessExtraction } from '../types/process';

/**
 * Traceability between the SOP text and the diagram:
 * - every element is linked to the SOP sentence it comes from (its `sourceText` quote from the LLM,
 *   or, without one, its name), so the UI can highlight the source of a selected element;
 * - every SOP step sentence is checked for at least one element, which gives the SOP coverage.
 *
 * Matching is fuzzy and aware of Indonesian affixes ("memeriksa" ↔ "periksa"), because the LLM
 * quotes loosely and task names use base verbs while SOP sentences use prefixed forms.
 */

export interface SopSentence {
  index: number;
  text: string;
  /** Character offsets in the original narrative. */
  start: number;
  end: number;
  /** A sentence that describes work (not a title, heading or table header). */
  isStep: boolean;
  elementIds: string[];
}

export interface TraceResult {
  sentences: SopSentence[];
  /** Element id → index of its source sentence, or null when it is not found in the SOP. */
  elementSentence: Record<string, number | null>;
  /** Tasks and decisions that are not in the SOP (assumptions by the AI). */
  inferredElementIds: string[];
  coverage: { steps: number; covered: number; percent: number };
}

const STOPWORDS = new Set(
  'yang dan atau dengan untuk dari pada oleh ke di dalam akan telah sudah jika apabila bila maka ini itu tersebut secara para serta setelah sebelum kepada bagi agar supaya karena juga tidak'.split(
    ' '
  )
);

const LIST_MARKER = /^\s*(?:\d+[.)]|[a-zA-Z][.)]|[-*•]|\[[ x]\])\s+/;

const NON_STEP_SECTION_HEADING =
  /^(?:\d+(?:\.\d+)*[.)]\s*|[A-Za-z][.)]\s*|#+\s*)?(?:tujuan|maksud dan tujuan|ruang lingkup|cakupan|definisi|istilah|pengertian|dasar hukum|landasan hukum|referensi|rujukan|ketentuan umum|kualifikasi pelaksana|peralatan(?:\s+dan\s+perlengkapan)?|peringatan|pencatatan(?:\s+dan\s+pendataan)?|pihak terkait|dokumen terkait|identitas sop|lampiran)\b/i;

const STEP_SECTION_HEADING =
  /^(?:\d+(?:\.\d+)*[.)]\s*|[A-Za-z][.)]\s*|#+\s*)?(?:prosedur|langkah(?:\s+kerja|\s+pelaksanaan)?|alur(?:\s+proses)?|matriks(?:\s+ringkasan)?(?:\s+alur)?|mekanisme|tata cara|uraian(?:\s+kegiatan|\s+prosedur)?|pelaksanaan|tahapan(?:\s+proses)?)\b/i;

function isSectionHeading(trimmed: string): boolean {
  if (trimmed.includes('|')) return false;
  if (trimmed.endsWith(':')) return true;
  if (/[.!?]$/.test(trimmed)) return false;
  const words = trimmed.replace(LIST_MARKER, '').trim().split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 10;
}

/** Split the narrative into sentences with offsets; table rows count as one sentence each. */
export function splitSentences(text: string): SopSentence[] {
  const out: SopSentence[] = [];
  let offset = 0;
  let firstContentLine = true;
  let inNonStepSection = false;
  for (const line of text.split('\n')) {
    const lineStart = offset;
    offset += line.length + 1;
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    const isTitle = firstContentLine && !/[.!?;:|]\s*$/.test(trimmedLine) && trimmedLine.split(/\s+/).length <= 10;
    firstContentLine = false;

    if (line.includes('|')) {
      inNonStepSection = false;
      const cells = line.split('|').map((c) => c.trim()).filter(Boolean);
      const separator = /^[\s|:-]+$/.test(line);
      const header = /\b(kegiatan|aktivitas|uraian|pelaksana|tahap|langkah|aktor|pic|output|sla)\b/i.test(line) && !/\d/.test(cells[0] || '');
      if (separator) continue;
      out.push(makeSentence(out.length, trimmedLine, lineStart + line.indexOf(trimmedLine), !header));
      continue;
    }

    const headingLike = isSectionHeading(trimmedLine);
    if (headingLike && NON_STEP_SECTION_HEADING.test(trimmedLine)) {
      inNonStepSection = true;
      out.push(makeSentence(out.length, trimmedLine, lineStart + line.indexOf(trimmedLine), false));
      continue;
    }
    if (headingLike && STEP_SECTION_HEADING.test(trimmedLine)) {
      inNonStepSection = false;
      out.push(makeSentence(out.length, trimmedLine, lineStart + line.indexOf(trimmedLine), false));
      continue;
    }
    if (
      inNonStepSection &&
      /^\d+[.)]\s+\S/.test(trimmedLine) &&
      !NON_STEP_SECTION_HEADING.test(trimmedLine) &&
      !/\b(?:adalah|merupakan|yaitu|yakni)\b/i.test(trimmedLine)
    ) {
      inNonStepSection = false;
    }

    const marker = line.match(LIST_MARKER);
    const bodyStart = marker ? marker[0].length : line.length - line.trimStart().length;
    const body = line.slice(bodyStart);
    // Sentence boundaries: . ! ? ; followed by whitespace.
    const re = /[^.!?;]+(?:[.!?;]+|$)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(body))) {
      const raw = m[0];
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const start = lineStart + bodyStart + m.index + raw.indexOf(trimmed);
      const words = trimmed.split(/\s+/).length;
      const isStep = !isTitle && !inNonStepSection && words >= 3 && !trimmed.endsWith(':');
      out.push(makeSentence(out.length, trimmed, start, isStep));
    }
  }
  return out;
}

function makeSentence(index: number, text: string, start: number, isStep: boolean): SopSentence {
  return { index, text, start, end: start + text.length, isStep, elementIds: [] };
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

/** Possible roots of an Indonesian word: strips meN-/di-/ber-/ter-/peN- and -kan/-an/-i/-nya. */
export function roots(word: string): Set<string> {
  const w = word.toLowerCase();
  const stems = new Set<string>([w]);
  const prefixes: Array<[RegExp, string[]]> = [
    [/^meng(.+)$/, ['', 'k']],
    [/^meny(.+)$/, ['s']],
    [/^mem(.+)$/, ['', 'p']],
    [/^men(.+)$/, ['', 't']],
    [/^me(.+)$/, ['']],
    [/^peng(.+)$/, ['', 'k']],
    [/^peny(.+)$/, ['s']],
    [/^pem(.+)$/, ['', 'p']],
    [/^pen(.+)$/, ['', 't']],
    [/^pe(.+)$/, ['']],
    [/^di(.+)$/, ['']],
    [/^ber(.+)$/, ['']],
    [/^ter(.+)$/, ['']],
  ];
  for (const [re, adds] of prefixes) {
    const m = w.match(re);
    if (m && m[1].length >= 3) adds.forEach((a) => stems.add(a + m[1]));
  }
  for (const s of Array.from(stems)) {
    for (const suffix of ['nya', 'kan', 'an', 'i']) {
      if (s.endsWith(suffix) && s.length - suffix.length >= 4) stems.add(s.slice(0, -suffix.length));
    }
  }
  return stems;
}

export function wordsMatch(a: string, b: string): boolean {
  if (a === b) return true;
  const ra = roots(a);
  const rb = roots(b);
  for (const x of Array.from(ra)) {
    if (rb.has(x)) return true;
    for (const y of Array.from(rb)) {
      if (x.length >= 5 && y.length >= 5 && (x.startsWith(y) || y.startsWith(x))) return true;
    }
  }
  return false;
}

/** Share of the query's words that appear in the sentence (affix-aware). */
function containment(queryWords: string[], sentenceWords: string[]): number {
  if (queryWords.length === 0) return 0;
  const hit = queryWords.filter((q) => sentenceWords.some((s) => wordsMatch(q, s))).length;
  return hit / queryWords.length;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Elements added by the normalizer (joins, explicit splits) are structural, not SOP content. */
const isStructural = (el: ProcessElement) => /^Gateway_(Join|Split)_/.test(el.id) || /^(Start|End)Event_Auto/.test(el.id);

export function traceProcess(process: SOPProcessExtraction, narrative = process.sopNarrative || ''): TraceResult {
  const sentences = splitSentences(narrative);
  const sentenceWords = sentences.map((s) => words(s.text));
  const elementSentence: Record<string, number | null> = {};

  const best = (query: string, threshold: number): number | null => {
    const q = norm(query);
    if (!q) return null;
    // Exact sentence first; then a sentence containing the quote; then a quote containing a whole
    // sentence (a fragment like '".' normalizes to nothing and must never match everything).
    const same = sentences.findIndex((s) => norm(s.text) === q);
    if (same >= 0) return same;
    const exact = sentences.findIndex((s) => {
      const t = norm(s.text);
      return t.length >= 3 && (t.includes(q) || (q.length > 20 && t.length >= 12 && q.includes(t)));
    });
    if (exact >= 0) return exact;
    const qw = words(query);
    let bestIdx: number | null = null;
    let bestScore = 0;
    sentences.forEach((s, i) => {
      const score = containment(qw, sentenceWords[i]);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    });
    return bestScore >= threshold ? bestIdx : null;
  };

  for (const el of process.elements) {
    if (isStructural(el)) {
      elementSentence[el.id] = null;
      continue;
    }
    let idx: number | null = null;
    if (el.sourceText && el.sourceText.trim()) {
      idx = best(el.sourceText, 0.6);
    } else if (el.sourceText !== undefined && el.type === 'exclusiveGateway' && el.name) {
      // Models often leave the quote empty for a decision they phrased as a question
      // ("Berkas lengkap?" for "Jika berkas lengkap, ..."): accept it only when every word matches.
      idx = best(el.name.replace(/\?$/, ''), 1);
    } else if (el.sourceText === undefined && el.name && (el.type.endsWith('Task') || el.type === 'exclusiveGateway')) {
      // No quote (local parser or older data): fall back to the element's name.
      idx = best(el.name.replace(/\?$/, ''), 0.6);
    }
    elementSentence[el.id] = idx;
    if (idx !== null) sentences[idx].elementIds.push(el.id);
  }

  const inferredElementIds = process.elements
    .filter(
      (el) =>
        !isStructural(el) &&
        (el.type.endsWith('Task') || (el.type === 'exclusiveGateway' && process.flows.filter((f) => f.sourceRef === el.id).length > 1)) &&
        elementSentence[el.id] === null
    )
    .map((el) => el.id);

  // "Perubahan: ..." lines are the change history written by chat revisions (e.g. a new position for a
  // step). When no element quotes them, they describe an edit already made, not a step to draw.
  const lineOf = (s: SopSentence) => {
    const from = narrative.lastIndexOf('\n', Math.max(0, s.start - 1)) + 1;
    const to = narrative.indexOf('\n', s.start);
    return narrative.slice(from, to < 0 ? undefined : to).trim();
  };
  for (const s of sentences) if (s.isStep && !s.elementIds.length && /^perubahan\s*:/i.test(lineOf(s))) s.isStep = false;
  // An answered clarification recorded in the SOP ("Klarifikasi: <question> Jawaban: <answer>") that only
  // changed an existing element (a new name, another position) is covered by the element it was about;
  // without such an element the answer is a note, not a step to draw.
  const answered = (process.clarifications || []).filter((c) => c.answer && c.question);
  const elementIds = new Set(process.elements.map((e) => e.id));
  for (const s of sentences) {
    if (!s.isStep || s.elementIds.length) continue;
    const line = lineOf(s);
    if (!/^klarifikasi\s*:/i.test(line)) continue;
    const c = answered.find((q) => norm(line).includes(norm(q.question).replace(/[?]+$/, '').trim()));
    if (!c) continue;
    if (c.elementId && elementIds.has(c.elementId)) s.elementIds.push(c.elementId);
    else s.isStep = false;
  }
  // A question is not a step to draw (e.g. a clarification question that was written into the SOP).
  for (const s of sentences) if (s.isStep && !s.elementIds.length && /\?\s*$/.test(s.text)) s.isStep = false;

  const steps = sentences.filter((s) => s.isStep);
  const covered = steps.filter((s) => s.elementIds.length > 0).length;
  return {
    sentences,
    elementSentence,
    inferredElementIds,
    coverage: { steps: steps.length, covered, percent: steps.length ? Math.round((covered / steps.length) * 100) : 100 },
  };
}
