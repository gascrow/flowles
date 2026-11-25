import { roots } from '../ai/trace';

/**
 * Reference library search (light RAG, no embeddings, works fully on-premise): documents are split
 * into sections, sections are scored against the question with Indonesian affix-aware keyword matching
 * (BM25-like weights), and the best sections go into the prompt as numbered sources [R1], [R2]...
 * The model must cite them; citations are checked against the sources that were actually provided.
 */
export interface ReferenceDoc {
  id: string;
  title: string;
  text: string;
}

export interface ReferenceSource {
  /** Marker used in the answer, e.g. "R1". */
  id: string;
  docId: string;
  title: string;
  /** Where in the document: "Pasal 5", "BAB II", "bagian 3". */
  locator: string;
  text: string;
}

const STOPWORDS = new Set(
  'yang dan atau dengan untuk dari pada oleh ke di dalam akan telah sudah jika apabila bila maka ini itu tersebut secara para serta setelah sebelum kepada bagi agar supaya karena juga tidak adalah ialah merupakan dapat harus wajib paling lama apa siapa bagaimana kapan berapa saja sop saya kami kita'.split(
    ' '
  )
);

const HEADING = /^\s*((?:BAB|Bab)\s+[IVXLC\d]+|Pasal\s+\d+[A-Za-z]?|(?:BAGIAN|Bagian)\s+[\w]+|(?:LAMPIRAN|Lampiran)\s*[\w.]*|\d+(?:\.\d+)*\.?\s+[A-Z][^\n]{2,60})/;

export const CHUNK_CHARS = 900;

/** Split a document into sections of about CHUNK_CHARS, each with its nearest heading as locator. */
export function chunkDocument(doc: ReferenceDoc): Array<{ docId: string; title: string; locator: string; text: string }> {
  const paragraphs = doc.text.split(/\n\s*\n|\n(?=\s*(?:BAB|Bab|Pasal|BAGIAN|Bagian|LAMPIRAN|Lampiran)\b)/).map((p) => p.trim()).filter(Boolean);
  const out: Array<{ docId: string; title: string; locator: string; text: string }> = [];
  let heading = '';
  let buf: string[] = [];
  let bufHeading = '';
  const flush = () => {
    if (!buf.length) return;
    out.push({ docId: doc.id, title: doc.title, locator: bufHeading || `bagian ${out.length + 1}`, text: buf.join('\n') });
    buf = [];
  };
  for (const para of paragraphs) {
    const h = para.match(HEADING);
    if (h) {
      flush();
      heading = h[1].replace(/\s+/g, ' ').trim().slice(0, 60);
    }
    if (!buf.length) bufHeading = heading;
    // Very long paragraphs are cut so one section never floods the prompt.
    for (let i = 0; i < para.length; i += CHUNK_CHARS) {
      const piece = para.slice(i, i + CHUNK_CHARS);
      if (buf.join('\n').length + piece.length > CHUNK_CHARS) {
        flush();
        bufHeading = heading;
      }
      buf.push(piece);
    }
  }
  flush();
  return out;
}

function terms(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

/** Best sections for the query across the given documents, numbered R1..Rk. */
export function retrieveSources(query: string, docs: ReferenceDoc[], k = 5): ReferenceSource[] {
  const chunks = docs.flatMap(chunkDocument);
  if (!chunks.length) return [];
  const queryTerms = Array.from(new Set(terms(query)));
  if (!queryTerms.length) return [];
  const queryRoots = queryTerms.map((t) => roots(t));
  const chunkRoots = chunks.map((c) => {
    const set = new Set<string>();
    for (const w of terms(c.text)) roots(w).forEach((r) => set.add(r));
    return set;
  });
  const has = (i: number, q: number) => Array.from(queryRoots[q]).some((r) => chunkRoots[i].has(r));
  // Rare words weigh more (idf), like BM25 without length normalisation.
  const idf = queryRoots.map((_, q) => {
    const df = chunks.filter((_, i) => has(i, q)).length;
    return df ? Math.log(1 + chunks.length / df) : 0;
  });
  const minMatched = Math.min(queryTerms.length, Math.max(2, Math.ceil(queryTerms.length * 0.2)));
  const scored = chunks
    .map((c, i) => {
      let score = 0;
      let matched = 0;
      queryRoots.forEach((_, q) => {
        if (has(i, q)) {
          score += idf[q];
          matched++;
        }
      });
      return { c, score, matched };
    })
    // Relevant = shares a real part of the question, not one common word like "pegawai":
    // at least 20% of the query terms and at least 2 of them (or all, for a one-word query).
    .filter((s) => s.score > 0 && s.matched >= minMatched)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
  return scored.map((s, i) => ({ id: `R${i + 1}`, docId: s.c.docId, title: s.c.title, locator: s.c.locator, text: s.c.text }));
}

/** Prompt block with the numbered sources. */
export function sourcesBlock(sources: ReferenceSource[]): string {
  if (!sources.length) return '';
  return sources.map((s) => `[${s.id}] ${s.title} — ${s.locator}\n"""\n${s.text}\n"""`).join('\n\n');
}

/**
 * Keep only citations of sources that were provided; unknown markers are removed from the answer.
 * Returns the cleaned answer and the cited sources (in marker order).
 */
export function verifyCitations(reply: string, sources: ReferenceSource[]): { reply: string; cited: ReferenceSource[] } {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const cited: ReferenceSource[] = [];
  const cleaned = reply.replace(/\s?\[(R\d+)\]/g, (whole, id: string) => {
    const src = byId.get(id);
    if (!src) return '';
    if (!cited.includes(src)) cited.push(src);
    return whole;
  });
  return { reply: cleaned, cited };
}
