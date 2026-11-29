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
const TABLE_ROW = /^\s*\|/;

export const CHUNK_CHARS = 900;

type Chunk = { docId: string; title: string; locator: string; text: string };

/** Flush table rows grouped to at most CHUNK_CHARS per chunk. */
function flushTable(rows: string[], docId: string, title: string, locator: string, out: Chunk[]): void {
  let buf: string[] = [];
  for (const row of rows) {
    if (buf.length && buf.join('\n').length + row.length + 1 > CHUNK_CHARS) {
      out.push({ docId, title, locator, text: buf.join('\n') });
      buf = [];
    }
    buf.push(row);
  }
  if (buf.length) out.push({ docId, title, locator, text: buf.join('\n') });
}

/** Split a document into sections of about CHUNK_CHARS, keeping Markdown table rows together. */
export function chunkDocument(doc: ReferenceDoc): Chunk[] {
  const paragraphs = doc.text.split(/\n\s*\n|\n(?=\s*(?:BAB|Bab|Pasal|BAGIAN|Bagian|LAMPIRAN|Lampiran)\b)/).map((p) => p.trim()).filter(Boolean);
  const out: Chunk[] = [];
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
    // Table blocks: keep rows together, do not slice by CHUNK_CHARS mid-row.
    const lines = para.split('\n');
    const tableLines = lines.filter((l) => TABLE_ROW.test(l));
    if (tableLines.length >= 2 && tableLines.length >= lines.length / 2) {
      flush();
      flushTable(tableLines, doc.id, doc.title, heading || `tabel ${out.length + 1}`, out);
      continue;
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

/** Root-aware term-frequency map for a chunk. */
function termFreq(text: string): Map<string, number> {
  const freq = new Map<string, number>();
  for (const w of terms(text)) {
    for (const r of Array.from(roots(w))) freq.set(r, (freq.get(r) ?? 0) + 1);
  }
  return freq;
}

const BM25_K1 = 1.5;
const BM25_B = 0.75;

/** Best sections for the query across the given documents, numbered R1..Rk (Okapi BM25). */
export function retrieveSources(query: string, docs: ReferenceDoc[], k = 5): ReferenceSource[] {
  const chunks = docs.flatMap(chunkDocument);
  if (!chunks.length) return [];
  const queryTerms = Array.from(new Set(terms(query)));
  if (!queryTerms.length) return [];
  const queryRoots = queryTerms.map((t) => roots(t));
  // Pre-compute per-chunk term-frequency maps and document lengths.
  const chunkFreqs = chunks.map((c) => termFreq(c.text));
  const dlArr = chunks.map((c) => terms(c.text).length);
  const avgdl = dlArr.reduce((a, b) => a + b, 0) / (dlArr.length || 1);
  // IDF: log(1 + N/df) using root matching.
  const idf = queryRoots.map((qroots) => {
    const df = chunkFreqs.filter((freq) => Array.from(qroots).some((r) => freq.has(r))).length;
    return df ? Math.log(1 + chunks.length / df) : 0;
  });
  const minMatched = Math.min(queryTerms.length, Math.max(2, Math.ceil(queryTerms.length * 0.2)));
  const scored = chunks
    .map((c, i) => {
      const freq = chunkFreqs[i];
      const dl = dlArr[i];
      let score = 0;
      let matched = 0;
      queryRoots.forEach((qroots, q) => {
        const tf = Math.max(0, ...Array.from(qroots).map((r) => freq.get(r) ?? 0));
        if (tf > 0) {
          // Okapi BM25 TF saturation + length normalisation.
          score += idf[q] * (tf * (BM25_K1 + 1)) / (tf + BM25_K1 * (1 - BM25_B + BM25_B * dl / avgdl));
          matched++;
        }
      });
      return { c, score, matched };
    })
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
