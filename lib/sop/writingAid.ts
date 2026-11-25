/**
 * Writing aid for the SOP text: a starting template, instant hints for the part the cursor is in
 * (purpose, people involved), and the prompt used to ask the AI for the next step.
 */
export type OrgKind = 'pemerintah' | 'perusahaan';

export function sopTemplate(title: string, org: OrgKind | null): string {
  const name = title && title !== 'Untitled File' ? title : 'SOP …';
  return `${name}

Tujuan:

Pihak yang terlibat:
- 

Langkah-langkah:
1. `;
}

export type Section = 'tujuan' | 'pihak' | 'langkah' | 'lain';

/** Which part of the SOP the end of the text is in (the nearest heading above it). */
export function currentSection(text: string): Section {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i].trim().toLowerCase();
    if (/^(\d+\.\s*)?tujuan\b/.test(l)) return 'tujuan';
    if (/^(\d+\.\s*)?(pihak|pelaksana|pihak terkait|pihak yang terlibat)\b/.test(l)) return 'pihak';
    if (/^(\d+\.\s*)?(langkah|prosedur|uraian prosedur|alur)\b/.test(l)) return 'langkah';
  }
  return 'lain';
}

/** Positions listed under "Pihak yang terlibat". */
export function listedActors(text: string): string[] {
  const out: string[] = [];
  let inside = false;
  for (const raw of text.split('\n')) {
    const l = raw.trim();
    if (/^(\d+\.\s*)?(pihak|pelaksana)/i.test(l)) {
      inside = true;
      continue;
    }
    if (inside && /^[A-Za-z].*:\s*$/.test(l)) break;
    if (inside) {
      const m = l.match(/^[-*•]\s*(.+?)(\s*\(.*\))?$/);
      if (m && m[1].trim()) out.push(m[1].trim());
    }
  }
  return out;
}

/** Number of the next step when the text ends inside the step list, e.g. "3. " → 3. */
export function nextStepNumber(text: string): number | null {
  const lines = text.split('\n');
  const last = lines[lines.length - 1];
  const m = last.match(/^\s*(\d+)\.\s*$/);
  if (m) return Number(m[1]);
  return null;
}

/** Instant hint (no AI) for the empty line at the end of the text. */
export function instantHint(text: string, org: OrgKind | null): string | null {
  const last = text.split('\n').pop() || '';
  if (last.trim() !== '' && !/^[-*•]\s*$/.test(last.trim())) return null;
  const section = currentSection(text);
  const who = org === 'perusahaan' ? 'Karyawan' : 'Pegawai';
  if (section === 'tujuan') return 'Memberikan pedoman … agar dilaksanakan seragam, tepat waktu, dan terdokumentasi.';
  if (section === 'pihak') {
    const n = listedActors(text).length;
    return [`${who} (pemohon)`, 'Atasan langsung (pemeriksa)', 'Kepala Bagian (penyetuju)', 'Petugas administrasi (pencatat)'][Math.min(n, 3)];
  }
  return null;
}

export function buildSuggestPrompt(text: string, section: Section, stepNumber: number | null): string {
  const task =
    section === 'langkah'
      ? `Tulis SATU langkah berikutnya${stepNumber ? ` (langkah nomor ${stepNumber})` : ''} untuk SOP ini, dalam satu kalimat: <jabatan dari "Pihak yang terlibat"> <kata kerja aktif> <objek>, tambahkan batas waktu ("paling lama ...") bila lazim, atau keputusan ("Jika ..., ...; jika tidak, ...") bila langkah ini memeriksa sesuatu. Jangan mengulang langkah yang sudah ada. Bila prosesnya sudah lengkap, tulis langkah penutup.`
      : section === 'tujuan'
        ? 'Tulis SATU kalimat tujuan untuk SOP ini (apa yang distandarkan dan untuk apa).'
        : section === 'pihak'
          ? 'Tulis SATU jabatan berikutnya yang terlibat dalam SOP ini, singkat, dengan perannya dalam kurung, misalnya "Kepala Bagian (penyetuju)".'
          : 'Tulis SATU kalimat berikutnya yang paling berguna untuk melengkapi SOP ini.';
  return `Anda membantu seseorang menulis SOP berbahasa Indonesia. ${task}
Jawab HANYA JSON {"suggestion": "..."} tanpa nomor urut dan tanpa tanda kutip tambahan.

NASKAH SAAT INI
"""
${text.slice(-4000)}
"""`;
}

export const SUGGEST_SCHEMA = {
  type: 'object',
  properties: { suggestion: { type: 'string' } },
  required: ['suggestion'],
} as const;

/** Clean the model's suggestion: one line, no numbering or list marker, no quotes. */
export function cleanSuggestion(raw: string): string {
  return raw
    .replace(/\s*\n\s*/g, ' ')
    .replace(/^\s*(\d+[.)]|[-*•])\s*/, '')
    .replace(/^["'“]+|["'”]+$/g, '')
    .trim()
    .slice(0, 300);
}

/* ---------- Pattern-based next step (no AI, no tokens) ---------- */

/** What the SOP is about, from its title: "SOP Pengajuan Cuti Pegawai" → "cuti pegawai". */
export function sopTopic(text: string): string {
  const first = (text.split('\n').find((l) => l.trim()) || '').trim();
  const t = first
    .replace(/^(standar operasional prosedur|sop)\s*/i, '')
    .replace(/^(pengajuan|penerbitan|permohonan|proses|prosedur|pengelolaan|penanganan|pelayanan|tata cara)\s+/i, '')
    .replace(/[.…:]+$/, '')
    .trim()
    .toLowerCase();
  return t && t !== '…' ? t : '';
}

/** Existing numbered steps in the step list. */
function stepsIn(text: string): string[] {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^(\d+\.\s*)?(langkah|prosedur|uraian prosedur|alur)\b/i.test(l.trim()));
  return lines
    .slice(start + 1)
    .map((l) => l.match(/^\s*\d+[.)]\s+(.+)$/)?.[1]?.trim() || '')
    .filter(Boolean);
}

/**
 * The next step following the usual shape of an SOP (submit → check → decide → record/issue → inform →
 * archive), using the positions listed under "Pihak yang terlibat". Instant, free, works on-premise;
 * less specific than the AI, which stays available on request.
 */
export function patternStepSuggestion(textBefore: string, org: OrgKind | null): string | null {
  if (nextStepNumber(textBefore) === null) return null;
  const actors = listedActors(textBefore);
  const requester = actors[0] || (org === 'perusahaan' ? 'Karyawan' : 'Pegawai');
  const checker = actors[1] || 'Atasan langsung';
  const approver = actors[2] || checker;
  const officer = actors[3] || actors[actors.length - 1] || 'Petugas administrasi';
  const topic = sopTopic(textBefore);
  const object = topic ? `permohonan ${topic}` : 'permohonan';
  const steps = stepsIn(textBefore).join(' ').toLowerCase();
  const has = (re: RegExp) => re.test(steps);

  if (!has(/aju|minta|permohon|daftar|isi formulir/)) return `${requester} mengajukan ${object} beserta dokumen persyaratan.`;
  if (!has(/periksa|meriksa|verifikasi|cek|teliti|neliti|validasi/)) return `${checker} memeriksa kelengkapan ${object} paling lama 1 hari kerja.`;
  if (!has(/jika|setuj|tolak|putus/)) return `Jika lengkap, ${approver} menyetujui ${object}; jika tidak, ${object} dikembalikan ke ${requester} untuk diperbaiki.`;
  if (!has(/catat|terbit|proses|input|buat surat/)) return `${officer} mencatat dan menerbitkan dokumen hasil ${object} paling lama 1 hari kerja.`;
  if (!has(/beritahu|terima|nerima|kirim|ngirim|sampaikan|nyampaikan|notifikasi|informasi/)) return `${officer} menyampaikan hasil ${object} kepada ${requester}.`;
  if (!has(/arsip|simpan|nyimpan/)) return `${officer} mengarsipkan dokumen ${object}.`;
  return null;
}
