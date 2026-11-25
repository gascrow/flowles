import type { SopIdentity, SopRow, SopTemplate } from './document';

/**
 * How complete the SOP document is, per editor step. Only fields that appear in the printed document of
 * the chosen template count; optional fields (revision date, logo, notes) do not.
 */
export type DocStep = 'identitas' | 'langkah' | 'pendukung';

export interface StepProgress {
  id: DocStep;
  filled: number;
  total: number;
}

const IDENTITY: Record<SopTemplate, Array<keyof SopIdentity>> = {
  permenpan: ['instansi', 'unitKerja', 'namaSop', 'nomorSop', 'tanggalPembuatan', 'tanggalEfektif', 'disahkanJabatan', 'disahkanNama', 'disahkanNip'],
  global: ['instansi', 'unitKerja', 'namaSop', 'nomorSop', 'versi', 'tanggalPembuatan', 'tanggalEfektif', 'disiapkanOleh', 'disahkanJabatan', 'disahkanNama'],
};

const SUPPORT: Record<SopTemplate, Array<keyof SopIdentity>> = {
  permenpan: ['dasarHukum', 'kualifikasiPelaksana', 'keterkaitan', 'peralatan', 'peringatan', 'pencatatan'],
  global: ['tujuan', 'ruangLingkup', 'definisi', 'pencatatan', 'referensi'],
};

const has = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.trim() !== '-';

export function documentProgress(identity: SopIdentity, rows: SopRow[], template: SopTemplate): { steps: StepProgress[]; percent: number } {
  const count = (keys: Array<keyof SopIdentity>) => keys.filter((k) => has(identity[k])).length;
  // Quality standards per step: requirements, time and output for activities; output for decisions.
  const rowFields = rows.flatMap((r) => (r.kind === 'keputusan' ? [r.output] : [r.kelengkapan, r.waktu, r.output]));
  const steps: StepProgress[] = [
    { id: 'identitas', filled: count(IDENTITY[template]), total: IDENTITY[template].length },
    { id: 'langkah', filled: rowFields.filter(has).length, total: rowFields.length },
    { id: 'pendukung', filled: count(SUPPORT[template]), total: SUPPORT[template].length },
  ];
  const filled = steps.reduce((n, s) => n + s.filled, 0);
  const total = steps.reduce((n, s) => n + s.total, 0);
  return { steps, percent: total ? Math.round((filled / total) * 100) : 0 };
}

/** Keys of identity fields and row cells that changed from empty to filled (to mark what autofill wrote). */
export function filledKeys(before: SopIdentity, after: SopIdentity, rowsBefore: SopRow[], rowsAfter: SopRow[]): string[] {
  const keys: string[] = [];
  for (const k of Object.keys(after) as Array<keyof SopIdentity>) if (!has(before[k]) && has(after[k])) keys.push(k);
  rowsAfter.forEach((r, i) => {
    const b = rowsBefore[i];
    if (!b) return;
    for (const k of ['kelengkapan', 'waktu', 'output', 'keterangan'] as const) if (!has(b[k]) && has(r[k])) keys.push(`row:${r.elementId}:${k}`);
  });
  return keys;
}
