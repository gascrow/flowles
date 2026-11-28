/**
 * Buku SOP: one document (a PermenPAN-RB SOP book, a procedures manual) holds many procedures. NORA-style
 * generators take one process per description and leave splitting to the user; here the document is
 * split into its procedures, so each becomes its own diagram.
 *
 * Boundaries, strongest first: a PermenPAN-RB header field ("Nama SOP: …"), a heading line that names a
 * procedure ("SOP Pengajuan Cuti", "Prosedur 3: Pengadaan Barang", "STANDAR OPERASIONAL PROSEDUR …").
 */

export interface BookSection {
  title: string;
  text: string;
  words: number;
}

const NAME_FIELD = /^\s*(?:\d+\.\s*)?nama\s+(?:sop|prosedur)\s*[:：]\s*(.*)$/i;
const HEADING = /^\s*(?:(?:\d+(?:\.\d+)*|[IVXLC]+|[A-Z])[.)]\s+)?(?:SOP|S\.O\.P\.?|Standar\s+Operasional\s+Prosedur|Prosedur(?:\s+Operasional)?)(?:\s+(?:Nomor|No\.?)\s*[\w./-]+|\s+\d+[a-z]?)?\s*[:\-–]?\s*(.{3,120})$/i;
const MIN_WORDS = 30;

const wc = (s: string) => s.split(/\s+/).filter(Boolean).length;

function cleanTitle(raw: string): string {
  return raw
    .replace(/^[\s:–-]+|[\s:–-]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^(tentang|mengenai)\s+/i, '')
    .slice(0, 100);
}

export function splitSopBook(text: string): BookSection[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const marks: Array<{ line: number; title: string; strong: boolean }> = [];
  lines.forEach((l, i) => {
    const field = l.match(NAME_FIELD);
    if (field) {
      const title = cleanTitle(field[1] || lines[i + 1] || '');
      if (title) marks.push({ line: i, title, strong: true });
      return;
    }
    const h = l.trim().length <= 140 ? l.match(HEADING) : null;
    // A heading is a short line, not a sentence inside a paragraph ("Prosedur ini berlaku untuk …").
    if (h && !/[.;]\s*$/.test(l.trim()) && !/^\s*(?:prosedur|sop)\s+(?:ini|tersebut|yang)\b/i.test(l)) marks.push({ line: i, title: cleanTitle(h[1]), strong: false });
  });
  // With PermenPAN-RB headers present, only they split (titles inside the table repeat the heading).
  const strong = marks.filter((m) => m.strong);
  const cuts = (strong.length >= 2 ? strong : marks).filter((m, i, arr) => i === 0 || m.line - arr[i - 1].line > 2);
  if (cuts.length < 2) return [{ title: firstTitle(lines), text: text.trim(), words: wc(text) }];

  const sections: BookSection[] = [];
  // Text before the first procedure (cover, foreword) is kept only when it is a procedure itself.
  cuts.forEach((m, i) => {
    // A PermenPAN-RB header block starts a few lines above "Nama SOP" (instansi, nomor): start at the field.
    const end = i + 1 < cuts.length ? cuts[i + 1].line : lines.length;
    const body = lines.slice(m.line, end).join('\n').trim();
    if (wc(body) >= MIN_WORDS) sections.push({ title: m.title, text: body, words: wc(body) });
  });
  return sections.length >= 2 ? sections : [{ title: firstTitle(lines), text: text.trim(), words: wc(text) }];
}

function firstTitle(lines: string[]): string {
  const first = lines.map((l) => l.trim()).find((l) => l.length > 3) || 'SOP';
  return cleanTitle(first);
}
