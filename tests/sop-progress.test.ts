import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentProgress, filledKeys } from '../lib/sop/progress';
import { EMPTY_IDENTITY, type SopRow } from '../lib/sop/document';

const rows: SopRow[] = [
  { elementId: 'T1', no: 1, kind: 'kegiatan', kegiatan: 'Ajukan', pelaksana: 'Pegawai', kelengkapan: 'Formulir', waktu: '', output: '', keterangan: '' },
  { elementId: 'G1', no: 2, kind: 'keputusan', kegiatan: 'Cukup?', pelaksana: '', kelengkapan: '', waktu: '', output: 'Keputusan', keterangan: '' },
];

test('document progress counts only printed fields of the template', () => {
  const identity = { ...EMPTY_IDENTITY, instansi: 'Pemkab', namaSop: 'SOP Cuti', tanggalRevisi: '-', dasarHukum: 'Perda 7/2024' };
  const p = documentProgress(identity, rows, 'permenpan');
  assert.deepEqual(p.steps.map((s) => [s.id, s.filled, s.total]), [
    ['identitas', 2, 9],
    ['langkah', 2, 4],
    ['pendukung', 1, 6],
  ]);
  assert.equal(p.percent, Math.round((5 / 19) * 100));
  assert.equal(documentProgress(identity, rows, 'global').steps[0].total, 10);
});

test('filled keys mark what autofill wrote, not what the user had', () => {
  const before = { ...EMPTY_IDENTITY, instansi: 'Pemkab' };
  const after = { ...before, instansi: 'Pemkab', tujuan: 'Pedoman cuti' };
  const rowsAfter = rows.map((r) => (r.elementId === 'T1' ? { ...r, waktu: '1 hari' } : r));
  assert.deepEqual(filledKeys(before, after, rows, rowsAfter), ['tujuan', 'row:T1:waktu']);
});
