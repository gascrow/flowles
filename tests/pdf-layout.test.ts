import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconstructPageText, reconstructPdfDocumentText, type PdfTextRun } from '../lib/server/pdfLayout';

test('reconstructPageText merges wrapped heading and reconstructs multi-line PDF table rows by coordinates', () => {
  // Simulates the exact PDF structure where cells are emitted out of row order and wrap across lines.
  const runs: PdfTextRun[] = [
    // Wrapped heading
    { str: '6. Matriks Ringkasan Alur dan Standar Waktu', x: 50, y: 80, width: 390, fontSize: 12 },
    { str: '(SLA)', x: 50, y: 95, width: 35, fontSize: 12 },

    // Table header (column 4 wrapped vertically)
    { str: 'Tahap', x: 50, y: 120, width: 40, fontSize: 10 },
    { str: 'Aktivitas Utama', x: 130, y: 120, width: 90, fontSize: 10 },
    { str: 'Aktor Pelaksana', x: 265, y: 120, width: 90, fontSize: 10 },
    { str: 'Output /', x: 385, y: 114, width: 45, fontSize: 10 },
    { str: 'Dokumen', x: 385, y: 126, width: 55, fontSize: 10 },
    { str: 'Estimasi SLA', x: 475, y: 120, width: 70, fontSize: 10 },

    // Row 1 (intentionally out of row order in stream, as PDF writers often emit cell-by-cell)
    { str: '1. Pengajuan', x: 50, y: 148, width: 65, fontSize: 10 },
    { str: 'Pengisian form &', x: 130, y: 148, width: 95, fontSize: 10 },
    { str: 'persetujuan atasan', x: 130, y: 160, width: 105, fontSize: 10 },
    { str: 'langsung', x: 130, y: 172, width: 50, fontSize: 10 },
    { str: 'Karyawan, Manajer', x: 265, y: 148, width: 98, fontSize: 10 },
    { str: 'Departemen', x: 265, y: 160, width: 65, fontSize: 10 },
    { str: 'Form F-FIN-01 &', x: 385, y: 148, width: 80, fontSize: 10 },
    { str: 'RAB/SPPD', x: 385, y: 160, width: 60, fontSize: 10 },
    { str: '1 Hari Kerja', x: 475, y: 148, width: 62, fontSize: 10 },

    // Row 2 (first column itself wraps: "2. Verifikasi &" -> "Otorisasi")
    { str: '2. Verifikasi &', x: 50, y: 194, width: 72, fontSize: 10 },
    { str: 'Otorisasi', x: 50, y: 206, width: 48, fontSize: 10 },
    { str: 'Cek tunggakan, anggaran,', x: 130, y: 194, width: 120, fontSize: 10 },
    { str: '& persetujuan berjenjang', x: 130, y: 206, width: 118, fontSize: 10 },
    { str: 'Staf Finance,', x: 265, y: 194, width: 68, fontSize: 10 },
    { str: 'Manajer Finance,', x: 265, y: 206, width: 88, fontSize: 10 },
    { str: 'Direktur', x: 265, y: 218, width: 45, fontSize: 10 },
    { str: 'Form F-FIN-01', x: 385, y: 194, width: 75, fontSize: 10 },
    { str: 'Terotorisasi', x: 385, y: 206, width: 60, fontSize: 10 },
    { str: '1–2 Hari Kerja', x: 475, y: 194, width: 72, fontSize: 10 },

    // Row 3
    { str: '3. Pencairan', x: 50, y: 240, width: 62, fontSize: 10 },
    { str: 'Pembayaran tunai atau', x: 130, y: 240, width: 112, fontSize: 10 },
    { str: 'transfer bank ke Pemohon', x: 130, y: 252, width: 120, fontSize: 10 },
    { str: 'Staf Finance', x: 265, y: 240, width: 65, fontSize: 10 },
    { str: 'Bukti Transfer /', x: 385, y: 240, width: 76, fontSize: 10 },
    { str: 'Kwitansi Kas', x: 385, y: 252, width: 66, fontSize: 10 },
    { str: 'Maks. 1 Hari', x: 475, y: 240, width: 64, fontSize: 10 },
    { str: 'Kerja setelah', x: 475, y: 252, width: 66, fontSize: 10 },
    { str: 'otorisasi', x: 475, y: 264, width: 45, fontSize: 10 },
  ];

  const text = reconstructPageText(runs);
  assert.ok(text.includes('6. Matriks Ringkasan Alur dan Standar Waktu (SLA)'), `got:\n${text}`);
  assert.ok(
    text.includes('| Tahap | Aktivitas Utama | Aktor Pelaksana | Output / Dokumen | Estimasi SLA |'),
    `header missing:\n${text}`
  );
  assert.ok(
    text.includes('| 1. Pengajuan | Pengisian form & persetujuan atasan langsung | Karyawan, Manajer Departemen | Form F-FIN-01 & RAB/SPPD | 1 Hari Kerja |'),
    `row 1 mangled:\n${text}`
  );
  assert.ok(
    text.includes('| 2. Verifikasi & Otorisasi | Cek tunggakan, anggaran, & persetujuan berjenjang | Staf Finance, Manajer Finance, Direktur | Form F-FIN-01 Terotorisasi | 1–2 Hari Kerja |'),
    `row 2 mangled:\n${text}`
  );
  assert.ok(
    text.includes('| 3. Pencairan | Pembayaran tunai atau transfer bank ke Pemohon | Staf Finance | Bukti Transfer / Kwitansi Kas | Maks. 1 Hari Kerja setelah otorisasi |'),
    `row 3 mangled:\n${text}`
  );
});

test('reconstructPageText unwraps soft prose wraps while keeping list items and paragraphs separate', () => {
  const runs: PdfTextRun[] = [
    { str: 'STANDAR OPERASIONAL PROSEDUR', x: 150, y: 50, width: 220, fontSize: 14 },
    { str: '1. Tujuan', x: 50, y: 80, width: 55, fontSize: 11 },
    { str: 'Prosedur ini disusun untuk memastikan setiap pengajuan dana operasional', x: 50, y: 100, width: 410, fontSize: 11 },
    { str: 'diverifikasi secara berjenjang sebelum pencairan dilakukan.', x: 50, y: 114, width: 320, fontSize: 11 },
    { str: '2. Langkah Pelaksanaan', x: 50, y: 140, width: 130, fontSize: 11 },
    { str: 'a. Pemohon mengisi formulir pengajuan dan melampirkan rencana anggaran', x: 50, y: 158, width: 405, fontSize: 11 },
    { str: 'yang telah ditandatangani oleh atasan langsung.', x: 64, y: 172, width: 260, fontSize: 11 },
    { str: '-- 1 of 2 --', x: 250, y: 780, width: 60, fontSize: 9 },
  ];

  const text = reconstructPdfDocumentText([runs]);
  assert.equal(
    text,
    [
      'STANDAR OPERASIONAL PROSEDUR',
      '',
      '1. Tujuan',
      'Prosedur ini disusun untuk memastikan setiap pengajuan dana operasional diverifikasi secara berjenjang sebelum pencairan dilakukan.',
      '2. Langkah Pelaksanaan',
      'a. Pemohon mengisi formulir pengajuan dan melampirkan rencana anggaran yang telah ditandatangani oleh atasan langsung.',
    ].join('\n')
  );
});

test('reconstructPdfDocumentText merges tables that continue onto the next page with a repeated header', () => {
  const page1: PdfTextRun[] = [
    { str: 'Tahap', x: 50, y: 100, width: 40, fontSize: 10 },
    { str: 'Aktivitas', x: 140, y: 100, width: 55, fontSize: 10 },
    { str: 'Aktor', x: 280, y: 100, width: 35, fontSize: 10 },
    { str: '1. Pengajuan', x: 50, y: 120, width: 65, fontSize: 10 },
    { str: 'Mengisi formulir', x: 140, y: 120, width: 85, fontSize: 10 },
    { str: 'Pemohon', x: 280, y: 120, width: 48, fontSize: 10 },
  ];
  const page2: PdfTextRun[] = [
    { str: 'Tahap', x: 50, y: 80, width: 40, fontSize: 10 },
    { str: 'Aktivitas', x: 140, y: 80, width: 55, fontSize: 10 },
    { str: 'Aktor', x: 280, y: 80, width: 35, fontSize: 10 },
    { str: '2. Verifikasi', x: 50, y: 100, width: 62, fontSize: 10 },
    { str: 'Memeriksa dokumen', x: 140, y: 100, width: 100, fontSize: 10 },
    { str: 'Petugas', x: 280, y: 100, width: 42, fontSize: 10 },
  ];

  const doc = reconstructPdfDocumentText([page1, page2]);
  assert.equal(
    doc,
    [
      '| Tahap | Aktivitas | Aktor |',
      '| --- | --- | --- |',
      '| 1. Pengajuan | Mengisi formulir | Pemohon |',
      '| 2. Verifikasi | Memeriksa dokumen | Petugas |',
    ].join('\n')
  );
});
