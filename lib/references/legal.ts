import type { ReferenceDoc } from './retrieve';
import { retrieveSources } from './retrieve';

/**
 * Legal basis ("Dasar Hukum") from the user's reference library. The title is read from the uploaded
 * regulation itself (its heading "PERATURAN ... NOMOR 7 TAHUN 2024 TENTANG ..."), never written by the
 * AI, and a document is only used when the SOP text matches part of its content.
 */

const KIND =
  /(UNDANG-UNDANG|PERATURAN\s+PEMERINTAH\s+PENGGANTI\s+UNDANG-UNDANG|PERATURAN|KEPUTUSAN|INSTRUKSI|SURAT\s+EDARAN|QANUN)\b/i;

const SMALL = new Set(['tentang', 'dan', 'atau', 'di', 'ke', 'dari', 'pada', 'untuk', 'dengan', 'yang', 'serta', 'dalam', 'atas', 'oleh', 'bagi']);
const KEEP_UPPER = /^(RI|PNS|ASN|BUMN|BUMD|DPR|DPRD|UMKM|SOP|II|III|IV|VI|VII|VIII|IX|XI|XII)$/;

function titleCase(s: string): string {
  return s
    .split(' ')
    .map((w, i) => {
      if (!w) return w;
      if (KEEP_UPPER.test(w)) return w;
      const lower = w.toLowerCase();
      if (i > 0 && SMALL.has(lower)) return lower;
      // Hyphenated words: Undang-Undang, Pemerintah-Daerah.
      return lower.replace(/(^|-)([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
    })
    .join(' ');
}

/**
 * The formal title of a regulation, e.g. "Peraturan Daerah Kabupaten X Nomor 7 Tahun 2024 tentang
 * Tata Cara Cuti". Null when the document has no recognisable heading with a number and a year.
 */
export function legalTitle(doc: ReferenceDoc): string | null {
  const head = doc.text.slice(0, 2500).replace(/\r/g, '');
  const lines = head.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const start = lines.findIndex((l) => KIND.test(l) && !/^(menimbang|mengingat|memutuskan|menetapkan)\b/i.test(l));
  if (start < 0) return null;
  // The heading runs over a few lines: kind + issuer, NOMOR .. TAHUN .., TENTANG, subject. The subject
  // ends where the preamble starts.
  const joined = lines.slice(start, start + 8).join(' ').replace(/\s+/g, ' ');
  const m = joined.match(
    /^(.*?)\bNOMOR\s*:?\s*([\w./-]+)\s+TAHUN\s+(\d{4})(?:\s+TENTANG\s+(.+?))?(?=\s+(?:DENGAN RAHMAT|MENIMBANG|Menimbang|PRESIDEN|GUBERNUR|BUPATI|WALI ?KOTA|MENTERI|KEPALA|BAB\s|Pasal\s)|$)/i
  );
  if (!m || !m[1].trim()) return null;
  const kind = titleCase(m[1].trim().replace(/,$/, ''));
  // The subject ends at a note in brackets or a sentence break.
  const subjectText = m[4] ? m[4].replace(/\s*[([].*$/, '').replace(/[.;]\s.*$/, '').trim() : '';
  const subject = subjectText ? ` tentang ${titleCase(subjectText).replace(/^./, (c) => c.toUpperCase())}` : '';
  return `${kind} Nomor ${m[2]} Tahun ${m[3]}${subject}`.replace(/\s+/g, ' ').trim();
}

export interface LegalBasis {
  docId: string;
  title: string;
}

/** Regulations from the chosen reference documents whose content matches the SOP text. */
export function relevantLegalBasis(narrative: string, docs: ReferenceDoc[]): LegalBasis[] {
  const out: LegalBasis[] = [];
  for (const doc of docs) {
    const title = legalTitle(doc);
    if (!title) continue;
    if (retrieveSources(narrative, [doc], 1).length === 0) continue;
    out.push({ docId: doc.id, title });
  }
  return out;
}
