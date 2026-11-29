/**
 * Buku SOP: one document (a PermenPAN-RB SOP book, a procedures manual) holds many procedures. NORA-style
 * generators take one process per description and leave splitting to the user; here the document is
 * split into its procedures, so each becomes its own diagram.
 *
 * Boundaries, strongest first:
 * 1. a PermenPAN-RB header field ("Nama SOP: …");
 * 2. a cover header block, the table every SOP of a regional office starts with ("NOMOR DOKUMEN | NOMOR
 *    REVISI | HALAMAN"); its title is whatever the block holds that the other covers do not (the office
 *    name, the "STANDAR OPERASIONAL PROSEDUR (SOP)" banner and the field labels repeat on every cover);
 * 3. a heading line that names a procedure ("SOP Pengajuan Cuti", "Prosedur 3: Pengadaan Barang").
 *
 * A page header that repeats on every page ("Standar Operasional Prosedur (SOP)") names no procedure, and
 * the "ALUR …" and "FLOW CHART …" pages that follow a cover belong to the same procedure.
 */

export interface BookSection {
  title: string;
  text: string;
  words: number;
}

const NAME_FIELD = /^\s*(?:\d+\.\s*)?nama\s+(?:sop|prosedur)\s*[:：]\s*(.*)$/i;
/** The same field as a table row, as the PDF extraction rebuilds it: "| Nama SOP | : | Pengajuan Cuti |". */
const NAME_CELL = /^\s*\|\s*(?:\d+\.\s*)?nama\s+(?:sop|prosedur)\s*[:：]?\s*\|(.*)$/i;
/** The field label alone on its line, the title on the next one. */
const NAME_LABEL = /^\s*(?:\d+\.\s*)?nama\s+(?:sop|prosedur)\s*[:：]?\s*$/i;
/** "Nomor SOP" opens the PermenPAN-RB header a few lines above "Nama SOP". */
const NUMBER_FIELD = /\bno(?:mor|\.)?\s*sop\b/i;
const HEADING = /^\s*(?:(?:\d+(?:\.\d+)*|[IVXLC]+|[A-Z])[.)]\s+)?(?:SOP|S\.O\.P\.?|Standar\s+Operasional\s+Prosedur|Prosedur(?:\s+Operasional)?)(?:\s+(?:Nomor|No\.?)\s*[\w./-]+|\s+\d+[a-z]?)?\s*[:\-–]?\s*(.{3,120})$/i;
/** "NOMOR DOKUMEN" / "No. Dok" of a cover header; the next field labels confirm it is the header table. */
const DOC_FIELD = /\bno(?:mor|\.)?\s*dok(?:umen)?\b/i;
const DOC_FIELD_NEAR = /\brevisi\b|\bhalaman\b|\btanggal\b|\btgl\b/i;
const BANNER = /standar\s+operasional\s+prosedur/i;
/** A captured heading title that is only the abbreviation: "(SOP)", "SOP", "S.O.P.". */
const GENERIC_TITLE = /^[\s([]*s\.?\s*o\.?\s*p\.?[\s)\]]*$/i;
const MIN_WORDS = 30;
/** How far above the document-number field a cover's banner and title may start. */
const COVER_LOOKBACK = 12;

const wc = (s: string) => s.split(/\s+/).filter(Boolean).length;

function cleanTitle(raw: string): string {
  return raw
    .replace(/^[\s:–,-]+|[\s:–,-]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^(tentang|mengenai)\s+/i, '')
    .slice(0, 100);
}

type Mark = { line: number; title: string };

export function splitSopBook(text: string): BookSection[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const strong: Mark[] = [];
  const weak: Mark[] = [];
  lines.forEach((l, i) => {
    const field = l.match(NAME_FIELD);
    const cell = field ? null : l.match(NAME_CELL);
    if (field || cell || NAME_LABEL.test(l)) {
      const raw = field
        ? field[1] || nextText(lines, i)
        : cell
          ? cell[1].split('|').map((c) => c.trim()).find((c) => c && !/^[:：]$/.test(c)) || ''
          : nextText(lines, i);
      const title = cleanTitle(raw.replace(/^[:：]\s*/, ''));
      if (title) strong.push({ line: headerStart(lines, i), title });
      return;
    }
    const h = l.trim().length <= 140 ? l.match(HEADING) : null;
    // A heading is a short line, not a sentence inside a paragraph ("Prosedur ini berlaku untuk …"), and it
    // names something: a bare "(SOP)" is the page header or the cover banner.
    if (!h || /[.;]\s*$/.test(l.trim()) || /^\s*(?:prosedur|sop)\s+(?:ini|tersebut|yang)\b/i.test(l)) return;
    const title = cleanTitle(h[1]);
    if (title && !GENERIC_TITLE.test(title)) weak.push({ line: i, title });
  });

  let cuts: Mark[];
  if (strong.length >= 2) {
    // With PermenPAN-RB headers present, only they split (titles inside the table repeat the heading).
    cuts = strong;
  } else {
    const covers = coverMarks(lines);
    if (covers.length >= 2) {
      cuts = covers;
    } else {
      // The same heading on consecutive pages (a running title) is one procedure.
      cuts = weak.filter((m, i, arr) => i === 0 || (m.line - arr[i - 1].line > 2 && m.title.toLowerCase() !== arr[i - 1].title.toLowerCase()));
      if (cuts.length < 2) cuts = fallbackMarks(lines);
    }
  }
  if (cuts.length < 2) return [{ title: firstTitle(lines), text: text.trim(), words: wc(text) }];

  const sections: BookSection[] = [];
  // Text before the first procedure (cover, foreword) is kept only when it is a procedure itself.
  cuts.forEach((m, i) => {
    const end = i + 1 < cuts.length ? cuts[i + 1].line : lines.length;
    const body = lines.slice(m.line, end).join('\n').trim();
    if (wc(body) >= MIN_WORDS) sections.push({ title: m.title, text: body, words: wc(body) });
  });
  return sections.length >= 2 ? sections : [{ title: firstTitle(lines), text: text.trim(), words: wc(text) }];
}

/** The first non-empty line after line i. */
function nextText(lines: string[], i: number): string {
  for (let j = i + 1; j < Math.min(lines.length, i + 4); j += 1) if (lines[j].trim()) return lines[j].replace(/^\s*\|/, '').split('|')[0];
  return '';
}

/** A PermenPAN-RB header starts at its "Nomor SOP" field when that sits just above "Nama SOP". */
function headerStart(lines: string[], i: number): number {
  for (let j = i - 1; j >= Math.max(0, i - 8); j -= 1) if (NUMBER_FIELD.test(lines[j])) return j;
  return i;
}

// ---------- Weaker headings, used only when no SOP header or "SOP …" heading splits the book ----------
const CHAPTER = /^\s*BAB\s+(?:[IVXLC]+|\d+)\b\s*[.:\-–]?\s*(.*)$/;
const NUMBERED_CAPS = /^\s*(?:\d{1,3}|[IVXLC]+|[A-Z])[.)]\s+([A-Z][A-Z0-9 ,&/()'’-]{3,110})$/;
const CAPS_TITLE = /^[A-Z][A-Z0-9 ,&/()'’-]{3,110}$/;
/** Words that open a section of one SOP or of the book itself, not the name of a procedure. */
const SECTION_LABELS = new Set([
  'pengertian', 'definisi', 'tujuan', 'ruang', 'kebijakan', 'dasar', 'referensi', 'prosedur', 'uraian', 'langkah',
  'lampiran', 'pihak', 'keterangan', 'pelaksana', 'mutu', 'kelengkapan', 'waktu', 'output', 'peralatan',
  'perlengkapan', 'peringatan', 'pencatatan', 'pendataan', 'kualifikasi', 'keterkaitan', 'aktivitas', 'aktifitas',
  'dokumen', 'catatan', 'flowchart', 'flow', 'diagram', 'bagan', 'alur', 'standar', 'daftar', 'kata', 'pendahuluan',
  'penutup', 'nomor', 'no', 'tanggal', 'disahkan', 'ditetapkan', 'nama', 'kepala', 'nip', 'dinas', 'badan', 'pemerintah',
  'kementerian', 'sekretariat', 'bagian', 'bidang', 'seksi', 'subbagian', 'sub', 'unit', 'ket', 'jumlah', 'tabel',
]);

/**
 * Chapters ("BAB II MUTASI PEGAWAI"), numbered titles in capitals ("3. PENGAJUAN CUTI") or bare titles in
 * capitals. A candidate is a cut only when the text up to the next candidate is long enough to be a
 * procedure; otherwise it is a label inside one (its text stays with the procedure before it).
 */
function fallbackMarks(lines: string[]): Mark[] {
  const counts = new Map<string, number>();
  for (const l of lines) {
    const k = l.trim();
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const tiers: Array<(l: string, i: number) => string | null> = [
    (l, i) => {
      const m = l.match(CHAPTER);
      return m ? m[1].trim() || nextText(lines, i).trim() : null;
    },
    (l) => l.match(NUMBERED_CAPS)?.[1] ?? null,
    (l) => (CAPS_TITLE.test(l.trim()) ? l.trim() : null),
  ];
  for (const tier of tiers) {
    const found: Mark[] = [];
    lines.forEach((l, i) => {
      if (l.trim().length > 120 || (counts.get(l.trim()) ?? 0) >= 3) return;
      const raw = tier(l, i);
      if (!raw) return;
      const title = cleanTitle(raw);
      const first = title.toLowerCase().split(/[\s,/(]+/)[0];
      // Not a label, a table-of-contents line ending in a page number, or a one-word fragment.
      if (!title || SECTION_LABELS.has(first) || /\d\s*$/.test(title) || title.split(' ').length < 2) return;
      found.push({ line: i, title });
    });
    const cuts: Mark[] = [];
    found.forEach((m, k) => {
      const end = k + 1 < found.length ? found[k + 1].line : lines.length;
      if (wc(lines.slice(m.line, end).join(' ')) < MIN_WORDS) return;
      if (cuts.length && cuts[cuts.length - 1].title.toLowerCase() === m.title.toLowerCase()) return;
      cuts.push(m);
    });
    if (cuts.length >= 2) return cuts;
  }
  return [];
}

/** Each cover header block: where its procedure starts, and its title. */
function coverMarks(lines: string[]): Mark[] {
  const fields: number[] = [];
  lines.forEach((l, i) => {
    if (!DOC_FIELD.test(l)) return;
    if (!DOC_FIELD_NEAR.test(lines.slice(i, i + 4).join(' '))) return;
    if (fields.length && i - fields[fields.length - 1] <= 3) return;
    fields.push(i);
  });
  if (fields.length < 2) return [];

  // A banner line found on more lines than there are covers is the page header, not a cover's banner.
  const bannerCount = new Map<string, number>();
  for (const l of lines) if (BANNER.test(l)) bannerCount.set(l.trim(), (bannerCount.get(l.trim()) ?? 0) + 1);
  const isPageHeader = (l: string) => (bannerCount.get(l.trim()) ?? 0) > fields.length;

  // The block of each cover: from its banner (or a few lines up) to the document-number field.
  const blocks = fields.map((f, k) => {
    const floor = Math.max(k ? fields[k - 1] + 1 : 0, f - COVER_LOOKBACK);
    let start = -1;
    let header = -1;
    for (let j = f - 1; j >= floor; j -= 1) {
      if (!BANNER.test(lines[j])) continue;
      if (isPageHeader(lines[j])) header = j;
      else start = j;
    }
    if (start < 0) start = header >= 0 ? header : Math.max(floor, f - 4);
    const head = lines[f].slice(0, lines[f].search(DOC_FIELD));
    return { start, tokens: tokenize([...lines.slice(start, f), head]) };
  });

  // Word pairs that most covers share are the office name, the banner and field labels, not a title.
  const df = new Map<string, number>();
  for (const b of blocks) {
    for (const pair of new Set(pairs(b.tokens))) df.set(pair, (df.get(pair) ?? 0) + 1);
  }
  const threshold = blocks.length < 3 ? blocks.length : Math.max(3, Math.ceil(blocks.length * 0.6));
  const shared = (pair: string | null) => pair !== null && (df.get(pair) ?? 0) >= threshold;

  return blocks.map((b, k) => {
    const kept = b.tokens.filter((t, i) => {
      if (!t.key || t.key === 'sop') return false;
      const prev = i > 0 && b.tokens[i - 1].key ? `${b.tokens[i - 1].key} ${t.key}` : null;
      const next = i + 1 < b.tokens.length && b.tokens[i + 1].key ? `${t.key} ${b.tokens[i + 1].key}` : null;
      return !shared(prev) && !shared(next);
    });
    let title = cleanTitle(kept.map((t) => t.word).join(' '));
    // A bracket whose closing words were shared with the office name ("(HUT PROVINSI JAMBI)").
    if ((title.match(/\(/g) ?? []).length > (title.match(/\)/g) ?? []).length) title += ')';
    return { line: b.start, title: title && !GENERIC_TITLE.test(title) ? title : `Prosedur ${k + 1}` };
  });
}

/** Words of a block; a table cell border or an empty line breaks a word pair (key ''). */
function tokenize(blockLines: string[]): Array<{ word: string; key: string }> {
  const out: Array<{ word: string; key: string }> = [];
  for (const line of blockLines) {
    for (const cell of line.split('|')) {
      for (const word of cell.trim().split(/\s+/).filter(Boolean)) {
        out.push({ word, key: word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') });
      }
      out.push({ word: '', key: '' });
    }
  }
  return out;
}

function pairs(tokens: Array<{ key: string }>): string[] {
  const out: string[] = [];
  for (let i = 1; i < tokens.length; i += 1) {
    if (tokens[i - 1].key && tokens[i].key) out.push(`${tokens[i - 1].key} ${tokens[i].key}`);
  }
  return out;
}

function firstTitle(lines: string[]): string {
  const first = lines.map((l) => l.trim()).find((l) => l.length > 3 && !GENERIC_TITLE.test(l)) || 'SOP';
  return cleanTitle(first);
}
