import type { SOPProcessExtraction } from '../types/process';
import { toIsoDuration } from '../bpmn/executable';
import { traceProcess } from '../ai/trace';
import type { SopIdentity, SopRow, SopTemplate } from './document';

/**
 * AI autofill for the SOP document, plus a cross-check of the finished document.
 *
 * The LLM proposes values for the identity fields and the quality standards of each step, using only
 * the SOP text. Legal references are the risky part (a made-up regulation in an official document is
 * worse than an empty field), so they are kept only when the SOP itself mentions them.
 */

export const AUTOFILL_SCHEMA = {
  type: 'object',
  properties: {
    namaSop: { type: 'string' },
    tujuan: { type: 'string' },
    ruangLingkup: { type: 'string' },
    definisi: { type: 'array', items: { type: 'string' } },
    kualifikasiPelaksana: { type: 'array', items: { type: 'string' } },
    keterkaitan: { type: 'array', items: { type: 'string' } },
    peralatan: { type: 'array', items: { type: 'string' } },
    peringatan: { type: 'string' },
    pencatatan: { type: 'array', items: { type: 'string' } },
    dasarHukum: { type: 'array', items: { type: 'string' } },
    langkah: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          no: { type: 'number' },
          kelengkapan: { type: 'string' },
          waktu: { type: 'string' },
          output: { type: 'string' },
        },
        required: ['no'],
      },
    },
    catatan: { type: 'array', items: { type: 'string' } },
  },
  required: ['langkah'],
} as const;

export function buildAutofillPrompt(narrative: string, rows: SopRow[], template: SopTemplate, library: string[] = []): string {
  const steps = rows
    .map((r) => `${r.no}. [${r.kind}] ${r.kegiatan} (pelaksana: ${r.pelaksana || '-'}${r.waktu ? `, waktu: ${r.waktu}` : ''})`)
    .join('\n');
  const kind =
    template === 'permenpan'
      ? 'SOP Administrasi Pemerintahan (format PermenPAN-RB No. 35 Tahun 2012)'
      : 'SOP perusahaan/industri (format umum gaya ISO 9001)';
  return `Anda menyusun dokumen ${kind} dari naskah SOP berikut. Kembalikan HANYA JSON.

ATURAN PENTING
- Gunakan HANYA informasi yang ada atau tersirat jelas di naskah SOP. Jangan mengarang.
- "dasarHukum": HANYA peraturan yang DISEBUT di naskah SOP atau ada di daftar PERATURAN DARI PUSTAKA REFERENSI
  (salin persis judul dan nomornya). Bila tidak ada, [].
- Untuk setiap langkah di daftar, isi "kelengkapan" (dokumen/syarat yang dibutuhkan), "waktu" (batas waktu,
  ambil dari naskah bila disebut, misalnya "30 menit"; kosongkan bila tidak disebut), dan "output" (hasil langkah).
- "kualifikasiPelaksana": kompetensi singkat per pelaksana. "peralatan": alat/aplikasi yang disebut atau jelas dibutuhkan.
- "peringatan": akibat bila SOP tidak dilaksanakan (satu kalimat). "pencatatan": dokumen/rekaman yang dihasilkan.
- "tujuan" dan "ruangLingkup": satu-dua kalimat. "definisi": istilah penting di naskah beserta artinya.
- "catatan": maksimal 5 ketidaksesuaian atau kekurangan yang Anda temukan antara naskah SOP dan daftar langkah
  (misalnya langkah di naskah yang tidak ada di daftar, batas waktu yang tidak konsisten). Kosongkan bila tidak ada.

DAFTAR LANGKAH (dari diagram)
${steps}
${library.length ? `\nPERATURAN DARI PUSTAKA REFERENSI (diunggah pengguna, isinya relevan dengan SOP ini)\n${library.map((t) => `- ${t}`).join('\n')}\n` : ''}
NASKAH SOP
"""
${narrative}
"""`;
}

export interface AutofillResult {
  identity: Partial<SopIdentity>;
  rows: Array<{ no: number; kelengkapan?: string; waktu?: string; output?: string }>;
  notes: string[];
  /** Legal references the model proposed that do not appear in the SOP (dropped). */
  droppedReferences: string[];
  /** Legal basis taken from the user's reference library (title read from the uploaded regulation). */
  libraryReferences?: string[];
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

/** A reference is kept when its numbers all appear in the SOP and most of its words do. */
export function referenceInText(reference: string, narrative: string): boolean {
  const text = narrative.toLowerCase();
  const nums = reference.match(/\d+/g) || [];
  if (nums.length === 0) return false; // a regulation without number/year cannot be verified
  if (!nums.every((n) => new RegExp(`\\b${n}\\b`).test(text))) return false;
  const textWords = new Set(words(narrative));
  const refWords = words(reference).filter((w) => !/^\d+$/.test(w));
  if (refWords.length === 0) return true;
  return refWords.filter((w) => textWords.has(w)).length / refWords.length >= 0.6;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const list = (v: unknown) =>
  Array.isArray(v) ? v.map(str).filter(Boolean).join('\n') : str(v);

export function parseAutofill(raw: string | null, rows: SopRow[], narrative: string, library: string[] = []): AutofillResult | null {
  if (!raw) return null;
  let data: any;
  try {
    data = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;

  const proposed: string[] = Array.isArray(data.dasarHukum) ? data.dasarHukum.map(str).filter(Boolean) : [];
  // A reference is allowed when the SOP mentions it or it is one of the user's library regulations.
  const allowedText = [narrative, ...library].join('\n');
  const numbersOf = (r: string) => (r.match(/\d+/g) || []).join('/');
  const libraryNumbers = new Set(library.map(numbersOf));
  const kept = proposed.filter((r) => referenceInText(r, allowedText));
  // A short form of a library regulation ("Perda No. 7 Tahun 2024") is covered by the full title.
  const dropped = proposed.filter((r) => !kept.includes(r) && !libraryNumbers.has(numbersOf(r)));
  // Library regulations are added even if the model left them out; the same regulation (same numbers)
  // is not listed twice.
  const fromLibrary: string[] = [];
  for (const title of library) {
    const same = kept.findIndex((k) => numbersOf(k) === numbersOf(title));
    if (same >= 0) kept[same] = title;
    else kept.push(title);
    fromLibrary.push(title);
  }

  const identity: Partial<SopIdentity> = {
    namaSop: str(data.namaSop),
    tujuan: str(data.tujuan),
    ruangLingkup: str(data.ruangLingkup),
    definisi: list(data.definisi),
    kualifikasiPelaksana: list(data.kualifikasiPelaksana),
    keterkaitan: list(data.keterkaitan),
    peralatan: list(data.peralatan),
    peringatan: str(data.peringatan),
    pencatatan: list(data.pencatatan),
    dasarHukum: kept.join('\n'),
  };
  for (const k of Object.keys(identity) as Array<keyof SopIdentity>) if (!identity[k]) delete identity[k];

  const valid = new Set(rows.map((r) => r.no));
  const rowPatches = (Array.isArray(data.langkah) ? data.langkah : [])
    .filter((l: any) => l && valid.has(Number(l.no)))
    .map((l: any) => ({ no: Number(l.no), kelengkapan: str(l.kelengkapan), waktu: str(l.waktu), output: str(l.output) }));

  const notes = (Array.isArray(data.catatan) ? data.catatan : []).map(str).filter(Boolean).slice(0, 5);
  return { identity, rows: rowPatches, notes, droppedReferences: dropped, libraryReferences: fromLibrary };
}

/** Fill only empty fields, so the user's own edits are never overwritten. Returns what was filled. */
export function applyAutofill(
  identity: SopIdentity,
  rows: SopRow[],
  result: AutofillResult
): { identity: SopIdentity; rows: SopRow[]; filled: number } {
  let filled = 0;
  const nextIdentity = { ...identity };
  for (const [k, v] of Object.entries(result.identity) as Array<[keyof SopIdentity, string]>) {
    if (v && !String(nextIdentity[k] || '').trim()) {
      (nextIdentity as any)[k] = v;
      filled++;
    }
  }
  const nextRows = rows.map((r) => {
    const p = result.rows.find((x) => x.no === r.no);
    if (!p) return r;
    const next = { ...r };
    for (const k of ['kelengkapan', 'waktu', 'output'] as const) {
      if (p[k] && !next[k].trim()) {
        next[k] = p[k]!;
        filled++;
      }
    }
    return next;
  });
  return { identity: nextIdentity, rows: nextRows, filled };
}

export interface DocumentCheck {
  severity: 'warning' | 'info';
  message: string;
}

const DURATION = /\b(\d+)\s*(menit|jam|hari(?:\s+kerja)?|minggu|pekan|bulan)\b/i;

/**
 * Cross-check the document against the diagram and the SOP text before it is downloaded.
 * Deterministic, so it works without a model and never invents problems.
 */
export function checkSopDocument(
  identity: SopIdentity,
  rows: SopRow[],
  process: SOPProcessExtraction,
  narrative: string,
  template: SopTemplate
): DocumentCheck[] {
  const checks: DocumentCheck[] = [];
  const byId = new Map(process.elements.map((e) => [e.id, e]));

  if (!identity.instansi.trim()) checks.push({ severity: 'warning', message: 'Nama instansi/organisasi belum diisi.' });
  if (!identity.nomorSop.trim()) checks.push({ severity: 'warning', message: 'Nomor SOP belum diisi.' });
  if (!identity.disahkanNama.trim() || !identity.disahkanJabatan.trim()) {
    checks.push({ severity: 'warning', message: 'Nama dan jabatan pengesah belum lengkap.' });
  }
  if (template === 'permenpan' && !identity.dasarHukum.trim()) {
    checks.push({
      severity: 'info',
      message: 'Dasar hukum kosong. AI hanya mengisinya dari peraturan yang disebut di naskah SOP atau dari Pustaka Referensi yang dipilih di chat. Pilih peraturannya di Pustaka Referensi atau tambahkan secara manual.',
    });
  }
  if (template === 'global' && (!identity.tujuan.trim() || !identity.ruangLingkup.trim())) {
    checks.push({ severity: 'warning', message: 'Tujuan dan ruang lingkup belum diisi.' });
  }

  // SOP sentences that state a deadline for a step whose time standard is still empty.
  if (narrative.trim()) {
    const trace = traceProcess(process, narrative);
    for (const r of rows) {
      // Decisions share their sentence with the step they lead to; the deadline belongs to that step.
      if (r.kind === 'keputusan') continue;
      const idx = trace.elementSentence[r.elementId];
      if (idx === null || idx === undefined || r.waktu.trim()) continue;
      const m = trace.sentences[idx].text.match(DURATION);
      if (m) checks.push({ severity: 'warning', message: `Langkah ${r.no} "${r.kegiatan}": SOP menyebut batas waktu "${m[0]}", tetapi kolom waktu kosong.` });
    }
  }

  // Time standard that disagrees with the SLA in the diagram.
  for (const r of rows) {
    const sla = byId.get(r.elementId)?.slaDuration;
    if (!sla || !r.waktu.trim()) continue;
    const a = toIsoDuration(sla);
    const b = toIsoDuration(r.waktu);
    if (a && b && a !== b) {
      checks.push({ severity: 'warning', message: `Langkah ${r.no} "${r.kegiatan}": waktu "${r.waktu}" berbeda dengan SLA di diagram "${sla}".` });
    }
  }

  const activities = rows.filter((r) => r.kind === 'kegiatan');
  const noOutput = activities.filter((r) => !r.output.trim()).length;
  if (noOutput > 0) checks.push({ severity: 'info', message: `${noOutput} dari ${activities.length} kegiatan belum punya output.` });
  const noTime = activities.filter((r) => !r.waktu.trim()).length;
  if (noTime > 0) checks.push({ severity: 'info', message: `${noTime} dari ${activities.length} kegiatan belum punya waktu (mutu baku).` });

  return checks;
}
