import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legalTitle, relevantLegalBasis } from '../lib/references/legal';
import { parseAutofill, buildAutofillPrompt } from '../lib/sop/autofill';
import type { SopRow } from '../lib/sop/document';

const perda = {
  id: 'ref-cuti-01',
  title: 'Perda cuti',
  text: 'PERATURAN DAERAH KABUPATEN SEMBADA\nNOMOR 7 TAHUN 2024\nTENTANG\nTATA CARA CUTI PEGAWAI\nDENGAN RAHMAT TUHAN YANG MAHA ESA\nBUPATI SEMBADA,\n\nPasal 4\nPegawai mengajukan permohonan cuti tahunan kepada atasan langsung paling lambat 3 hari kerja sebelum tanggal cuti. Atasan langsung memberikan persetujuan atau penolakan cuti.',
};

test('legal basis: the formal title is read from the regulation heading', () => {
  assert.equal(legalTitle(perda), 'Peraturan Daerah Kabupaten Sembada Nomor 7 Tahun 2024 tentang Tata Cara Cuti Pegawai');
  assert.equal(
    legalTitle({ id: 'b', title: 'x', text: 'UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 5 TAHUN 2014 TENTANG APARATUR SIPIL NEGARA' }),
    'Undang-Undang Republik Indonesia Nomor 5 Tahun 2014 tentang Aparatur Sipil Negara'
  );
  // Real PermenPAN-RB 35/2012 PDF: the cover text comes before the heading.
  const permenpan =
    'PEDOMAN PENYUSUNAN\nSTANDAR OPERASIONAL PROSEDUR\nADMINISTRASI PEMERINTAHAN\nKEMENTERIAN\nPENDAYAGUNAAN APARATUR NEGARA\nDAN REFORMASI BIROKRASI\nREPUBLIK INDONESIA\nTAHUN 2012\n\nMENTERI\nPENDAYAGUNAAN APARATUR NEGARA\nDAN REFORMASI BIROKRASI\nREPUBLIK INDONESIA\nPERATURAN\nMENTERI PENDAYAGUNAAN APARATUR NEGARA\nDAN REFORMASI BIROKRASI\nREPUBLIK INDONESIA\nNOMOR 35 TAHUN 2012\nTENTANG\nPEDOMAN PENYUSUNAN STANDAR OPERASIONAL PROSEDUR\nADMINISTRASI PEMERINTAHAN\nDENGAN RAHMAT TUHAN YANG MAHA ESA';
  assert.equal(
    legalTitle({ id: 'p', title: 'x', text: permenpan }),
    'Peraturan Menteri Pendayagunaan Aparatur Negara dan Reformasi Birokrasi Republik Indonesia Nomor 35 Tahun 2012 tentang Pedoman Penyusunan Standar Operasional Prosedur Administrasi Pemerintahan'
  );
  assert.equal(legalTitle({ id: 'c', title: 'x', text: 'Panduan internal pengajuan cuti, tanpa nomor peraturan.' }), null);
});

test('legal basis: only regulations whose content matches the SOP are used', () => {
  const cuti = 'Pegawai mengajukan permohonan cuti tahunan kepada atasan langsung. Atasan langsung menyetujui cuti.';
  const pengadaan = 'Staf mengajukan permintaan alat tulis. Petugas gudang menyiapkan barang.';
  assert.deepEqual(relevantLegalBasis(cuti, [perda]).map((b) => b.title), [legalTitle(perda)]);
  assert.deepEqual(relevantLegalBasis(pengadaan, [perda]), []);
});

test('autofill: library regulations are added, kept once, and other references still need the SOP text', () => {
  const rows: SopRow[] = [{ elementId: 'T1', no: 1, kind: 'kegiatan', kegiatan: 'Ajukan cuti', pelaksana: 'Pegawai', kelengkapan: '', waktu: '', output: '', keterangan: '' }];
  const title = legalTitle(perda)!;
  assert.match(buildAutofillPrompt('SOP cuti', rows, 'permenpan', [title]), /PERATURAN DARI PUSTAKA REFERENSI[\s\S]*Nomor 7 Tahun 2024/);
  const raw = JSON.stringify({
    langkah: [{ no: 1 }],
    dasarHukum: ['Perda Sembada No. 7 Tahun 2024', 'Undang-Undang Nomor 6 Tahun 2023 tentang Cipta Kerja'],
  });
  const r = parseAutofill(raw, rows, 'SOP cuti pegawai', [title])!;
  assert.equal(r.identity.dasarHukum, title, 'the library title replaces the short form of the same regulation');
  assert.deepEqual(r.libraryReferences, [title]);
  assert.deepEqual(r.droppedReferences, ['Undang-Undang Nomor 6 Tahun 2023 tentang Cipta Kerja']);
  // Without a library nothing changes.
  assert.deepEqual(parseAutofill(JSON.stringify({ langkah: [], dasarHukum: [] }), rows, 'SOP')!.libraryReferences, []);
});
