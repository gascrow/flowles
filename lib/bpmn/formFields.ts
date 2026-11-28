import type { FormFieldDefinition } from '../types/process';

/**
 * Form fields read from the SOP sentence of a user task, without AI: "Karyawan mengisi formulir cuti
 * berisi jenis cuti, tanggal mulai, tanggal selesai, dan alasan" gives four fields, "melampirkan KTP
 * dan surat pengantar" gives two file fields. NORA-style generators leave these to be filled in by hand
 * before deploy; here they are part of the generated diagram, so the task form in the tasklist is usable.
 */

const LIST_AFTER = /\b(?:form(?:ulir)?|isian|data|dokumen|berkas|permohonan|pengajuan|laporan|surat)\b[^.;\n]{0,80}?\b(?:yang\s+)?(?:berisi|memuat|meliputi|mencakup|terdiri\s+(?:dari|atas)|antara\s+lain|yaitu|seperti)\s*:?\s+([^.;\n]+)/i;
const ATTACH = /\b(?:melampirkan|lampiran(?:nya)?(?:\s+berupa)?|mengunggah|menyertakan|disertai(?:\s+dengan)?)\s+([^.;\n]+)/i;
const STOP_TAIL = /\s+(?:kepada|ke|untuk|melalui|lewat|pada|di|lalu|kemudian|sebelum|sesudah|setelah|paling|selambat|agar|supaya|dengan\s+batas)\b.*$/i;

const MAX_FIELDS = 12;

export function fieldId(label: string): string {
  const words = label
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);
  if (!words.length) return 'isian';
  const camel = words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('');
  return /^[a-z_]/.test(camel) ? camel : `f${camel}`;
}

function typeOf(label: string, attachment: boolean): FormFieldDefinition['type'] {
  const l = label.toLowerCase();
  if (attachment || /\b(lampiran|scan|pindaian|foto|fotokopi|salinan|bukti|file|berkas|dokumen|surat|ktp|kk|npwp|ijazah|sertifikat)\b/.test(l)) {
    return attachment || /\b(lampiran|scan|pindaian|foto|fotokopi|salinan|bukti|file)\b/.test(l) ? 'file' : 'string';
  }
  if (/\b(tanggal|tgl|waktu|jadwal|periode)\b/.test(l)) return 'date';
  if (/\b(jumlah|nominal|biaya|harga|total|besaran|nilai|lama|durasi|banyaknya|kuantitas|volume)\b/.test(l)) return 'number';
  return 'string';
}

/** "a, b, dan c" / "a, b serta c" → ["a", "b", "c"], each trimmed of trailing clauses. */
export function splitList(raw: string): string[] {
  const cut = raw.replace(STOP_TAIL, '');
  return cut
    .split(/\s*,\s*|\s+(?:dan|serta|maupun|atau)\s+/i)
    .map((s) => s.replace(/^(?:dan|serta|juga|berupa|yaitu)\s+/i, '').replace(/[()"“”]/g, '').trim())
    .filter((s) => s.length >= 2 && s.split(/\s+/).length <= 6 && !/^(lain-lain|lainnya|dll|dsb)$/i.test(s));
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Fields named in one SOP sentence. Empty when the sentence names none. */
export function inferFormFields(text: string | undefined): FormFieldDefinition[] {
  if (!text) return [];
  const out: FormFieldDefinition[] = [];
  const add = (label: string, attachment: boolean) => {
    const id = fieldId(label);
    if (out.length >= MAX_FIELDS || out.some((f) => f.id === id)) return;
    out.push({ id, label: capitalize(label), type: typeOf(label, attachment), required: true });
  };
  const list = text.match(LIST_AFTER);
  if (list) splitList(list[1]).forEach((l) => add(l, false));
  const attach = text.match(ATTACH);
  if (attach) splitList(attach[1]).forEach((l) => add(l, true));
  return out;
}
