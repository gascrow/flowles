import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAutofill, applyAutofill, checkSopDocument, referenceInText } from '../lib/sop/autofill';
import { buildSopRows, renderSopHtml, EMPTY_IDENTITY } from '../lib/sop/document';
import { prepareProcess } from '../lib/bpmn/executable';
import { REFERENCE_PROCESSES } from './fixtures/referenceProcesses';

const ref = REFERENCE_PROCESSES.find((r) => r.sop === 'izin-usaha-mikro')!;
const izin = prepareProcess(ref.process);
const NARRATIVE = `${ref.process.sopNarrative}\nDasar hukum: Peraturan Pemerintah Nomor 5 Tahun 2021 tentang Penyelenggaraan Perizinan Berusaha Berbasis Risiko.`;

test('references: kept only when the SOP itself cites them (numbers and words)', () => {
  assert.equal(referenceInText('Peraturan Pemerintah Nomor 5 Tahun 2021 tentang Perizinan Berusaha Berbasis Risiko', NARRATIVE), true);
  assert.equal(referenceInText('Undang-Undang Nomor 6 Tahun 2023 tentang Cipta Kerja', NARRATIVE), false);
  assert.equal(referenceInText('Peraturan daerah tentang perizinan', NARRATIVE), false, 'no number: cannot be verified');
});

test('autofill: invented regulations are dropped, valid step numbers kept', () => {
  const rows = buildSopRows(izin);
  const raw = JSON.stringify({
    namaSop: 'Penerbitan Izin Usaha Mikro',
    dasarHukum: ['Peraturan Pemerintah Nomor 5 Tahun 2021', 'Undang-Undang Nomor 6 Tahun 2023 tentang Cipta Kerja'],
    langkah: [
      { no: 1, kelengkapan: 'Formulir permohonan, KTP', output: 'Berkas permohonan' },
      { no: 999, output: 'tidak ada' },
    ],
    catatan: ['Naskah tidak menyebut apa yang terjadi bila verifikasi teknis gagal.'],
  });
  const r = parseAutofill(raw, rows, NARRATIVE)!;
  assert.equal(r.identity.dasarHukum, 'Peraturan Pemerintah Nomor 5 Tahun 2021');
  assert.deepEqual(r.droppedReferences, ['Undang-Undang Nomor 6 Tahun 2023 tentang Cipta Kerja']);
  assert.deepEqual(r.rows.map((x) => x.no), [1]);
  assert.equal(r.notes.length, 1);
  assert.equal(parseAutofill('bukan json', rows, NARRATIVE), null);
});

test('autofill: only empty fields are filled, user edits stay', () => {
  const rows = buildSopRows(izin);
  rows[0] = { ...rows[0], output: 'Output dari pengguna' };
  const result = { identity: { namaSop: 'Dari AI', peralatan: 'Komputer' }, rows: [{ no: 1, kelengkapan: 'KTP', output: 'Dari AI' }], notes: [], droppedReferences: [] };
  const out = applyAutofill({ ...EMPTY_IDENTITY, namaSop: 'Nama dari pengguna' }, rows, result);
  assert.equal(out.identity.namaSop, 'Nama dari pengguna');
  assert.equal(out.identity.peralatan, 'Komputer');
  assert.equal(out.rows[0].output, 'Output dari pengguna');
  assert.equal(out.rows[0].kelengkapan, 'KTP');
  assert.equal(out.filled, 2);
});

test('cross-check: deadline in the SOP but empty time, and time that disagrees with the SLA', () => {
  const rows = buildSopRows(izin).map((r) => ({ ...r, waktu: '' }));
  const verifikasi = rows.findIndex((r) => r.kegiatan === 'Verifikasi Teknis Permohonan');
  rows[verifikasi] = { ...rows[verifikasi], waktu: '5 hari' }; // SLA in the diagram: 2 hari kerja
  const checks = checkSopDocument(EMPTY_IDENTITY, rows, izin, ref.process.sopNarrative!, 'permenpan').map((c) => c.message);
  assert.ok(checks.some((m) => /Periksa Kelengkapan Berkas.*"30 menit"/.test(m)), checks.join('\n'));
  assert.ok(checks.some((m) => /Verifikasi Teknis Permohonan.*berbeda dengan SLA/.test(m)));
  assert.ok(checks.some((m) => /Dasar hukum kosong/.test(m)));
  assert.ok(checks.some((m) => /Nomor SOP belum diisi/.test(m)));
});

test('global template: ISO-style sections and responsibilities from the diagram', () => {
  const html = renderSopHtml({ ...EMPTY_IDENTITY, namaSop: 'Izin', tujuan: 'Menjamin layanan izin yang cepat' }, buildSopRows(izin), undefined, 'global');
  for (const h of ['Tujuan', 'Ruang Lingkup', 'Definisi', 'Tanggung Jawab', 'Prosedur', 'Riwayat Revisi', 'Disetujui oleh']) assert.match(html, new RegExp(h));
  assert.match(html, /Kepala Dinas/);
  assert.match(html, /Menjamin layanan izin yang cepat/);
});

test('cross-check: a decision is not asked for the deadline of the step in the same sentence', () => {
  const rows = buildSopRows(izin).map((r) => ({ ...r, waktu: '' }));
  const checks = checkSopDocument(EMPTY_IDENTITY, rows, izin, ref.process.sopNarrative!, 'permenpan').map((c) => c.message);
  assert.ok(!checks.some((m) => /Berkas lengkap\?/.test(m)), checks.join('\n'));
});
