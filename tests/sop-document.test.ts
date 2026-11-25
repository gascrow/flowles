import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSopRows, pelaksanaColumns, renderSopHtml, EMPTY_IDENTITY } from '../lib/sop/document';
import { prepareProcess } from '../lib/bpmn/executable';
import { REFERENCE_PROCESSES } from './fixtures/referenceProcesses';

const izin = prepareProcess(REFERENCE_PROCESSES.find((r) => r.sop === 'izin-usaha-mikro')!.process);

test('procedure rows: main path in diagram order, the default (revision) branch after it', () => {
  const rows = buildSopRows(izin);
  const names = rows.map((r) => r.kegiatan);
  assert.equal(names[0], 'Ajukan Permohonan dan Berkas');
  assert.equal(names[1], 'Periksa Kelengkapan Berkas');
  assert.equal(names[2], 'Berkas lengkap?');
  assert.ok(names.indexOf('Verifikasi Teknis Permohonan') < names.indexOf('Kembalikan Berkas ke Pemohon'));
  assert.deepEqual(rows.map((r) => r.no), rows.map((_, i) => i + 1));
});

test('procedure rows: decisions say where each answer leads; SLA becomes the time standard', () => {
  const rows = buildSopRows(izin);
  const decision = rows.find((r) => r.kind === 'keputusan')!;
  const verifikasi = rows.find((r) => r.kegiatan === 'Verifikasi Teknis Permohonan')!;
  const kembalikan = rows.find((r) => r.kegiatan === 'Kembalikan Berkas ke Pemohon')!;
  assert.match(decision.keterangan, new RegExp(`Lengkap: langkah ${verifikasi.no}`));
  assert.match(decision.keterangan, new RegExp(`Tidak lengkap: langkah ${kembalikan.no}`));
  assert.equal(rows.find((r) => r.kegiatan === 'Periksa Kelengkapan Berkas')!.waktu, '30 menit');
});

test('performer columns follow first appearance', () => {
  assert.deepEqual(pelaksanaColumns(buildSopRows(izin)), [
    'Pemohon',
    'Petugas Loket',
    'Kepala Seksi Perizinan',
    'Kepala Bidang',
    'Kepala Dinas',
  ]);
});

test('rendered document escapes user input and rejects non-image logos', () => {
  const html = renderSopHtml(
    { ...EMPTY_IDENTITY, instansi: '<script>alert(1)</script>', logoDataUrl: 'javascript:alert(1)', namaSop: 'Izin "Usaha"' },
    buildSopRows(izin)
  );
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('javascript:alert'));
  assert.ok(html.includes('Izin &quot;Usaha&quot;'));
});

test('rendered document has the identity page, procedure table and diagram page', () => {
  const html = renderSopHtml({ ...EMPTY_IDENTITY, namaSop: 'Penerbitan Izin' }, buildSopRows(izin), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.match(html, /Nomor SOP/);
  assert.match(html, /Dasar Hukum/);
  assert.match(html, /Mutu Baku/);
  assert.match(html, /Diagram Alur BPMN 2.0/);
  assert.match(html, /data:image\/svg\+xml;base64,/);
});
