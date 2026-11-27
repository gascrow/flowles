import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { test } from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { extractSopPdf, SopPdfError } from '../lib/server/sopPdf';
import { protectSopText } from '../lib/server/sopPrivacy';

function fixture(scanText?: string, scanFooter = '42') {
  const stream = (data: Buffer, attributes = '') => Buffer.concat([
    Buffer.from(`<< /Length ${data.length} ${attributes} >>\nstream\n`), data, Buffer.from('\nendstream'),
  ]);
  const objects = [
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
    Buffer.from(scanText === undefined ? '<< /Type /Pages /Count 1 /Kids [3 0 R] >>' : '<< /Type /Pages /Count 2 /Kids [3 0 R 6 0 R] >>'),
    Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>'),
    stream(Buffer.from('BT /F1 20 Tf 50 740 Td (Petugas menerima dokumen) Tj ET')),
    Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),
  ];
  if (scanText !== undefined) {
    const width = 900;
    const height = 700;
    const canvas = createCanvas(width, height);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#000';
    context.font = '48px Arial';
    context.fillText(scanText, 40, 140);
    const rgba = context.getImageData(0, 0, width, height).data;
    const gray = Buffer.alloc(width * height);
    for (let i = 0; i < gray.length; i += 1) gray[i] = rgba[i * 4];
    objects.push(
      Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Scan 8 0 R >> /Font << /F1 5 0 R >> >> /Contents 7 0 R >>'),
      stream(Buffer.from('BT /F1 18 Tf 50 40 Td (' + scanFooter + ') Tj ET q 550 0 0 440 32 300 cm /Scan Do Q')),
      stream(deflateSync(gray), `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode`),
    );
  }

  const buffers = [Buffer.from('%PDF-1.4\n')];
  const offsets = [0];
  let position = buffers[0].length;
  objects.forEach((object, index) => {
    offsets.push(position);
    const header = Buffer.from(`${index + 1} 0 obj\n`);
    const footer = Buffer.from('\nendobj\n');
    buffers.push(header, object, footer);
    position += header.length + object.length + footer.length;
  });
  const xref = offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  buffers.push(Buffer.from(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${xref}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${position}\n%%EOF`));
  return Buffer.concat(buffers);
}

const installedLanguages = spawnSync('tesseract', ['--list-langs'], { encoding: 'utf8', windowsHide: true }).stdout || '';
const canRunOcr = /^ind\r?$/m.test(installedLanguages) && /^eng\r?$/m.test(installedLanguages);

test('reads searchable PDFs without OCR', async () => {
  const result = await extractSopPdf(fixture());
  assert.deepEqual(result, { text: 'Petugas menerima dokumen', pages: 1, ocrPages: [] });
});

test('recognizes the scanned page in a mixed PDF even when it has a text footer', { skip: !canRunOcr && 'Tesseract with ind and eng is required' }, async () => {
  const result = await extractSopPdf(fixture('Petugas memeriksa berkas'));
  assert.equal(result.pages, 2);
  assert.deepEqual(result.ocrPages, [2]);
  assert.match(result.text, /Petugas menerima dokumen[\s\S]*Petugas memeriksa berkas/i);
});

test('recognizes embedded image text on a page with its own searchable text', { skip: !canRunOcr && 'Tesseract with ind and eng is required' }, async () => {
  const result = await extractSopPdf(fixture('Petugas memeriksa berkas', 'Catatan pengadaan'));
  assert.deepEqual(result.ocrPages, [2]);
  assert.match(result.text, /Petugas memeriksa berkas[\s\S]*Catatan pengadaan/i);
});

test('rejects a failed scan instead of returning only the searchable pages', { skip: !canRunOcr && 'Tesseract with ind and eng is required' }, async () => {
  await assert.rejects(extractSopPdf(fixture('')), (error) => error instanceof SopPdfError && error.status === 422);
});

test('passes scan text through the provisioned local model before releasing it', {
  skip: process.env.FLOWLESS_TEST_SOP_RUNTIME !== '1' && 'Requires the installed SOP OCR and NER runtime',
}, async () => {
  const result = await extractSopPdf(fixture('PT Sinar Galaksi Sentosa'));
  assert.deepEqual(result.ocrPages, [2]);
  assert.match(result.text, /PT Sinar Galaksi Sentosa/i);
  const protectedText = await protectSopText(
    result.text + '\nTim Pengadaan menghubungi Astra International. Rina Harsanti mengirim salinan ke sop@contoh.invalid.',
  );
  assert.doesNotMatch(protectedText, /Sinar Galaksi Sentosa|Astra International|Rina Harsanti|contoh\.invalid/i);
  assert.match(protectedText, /Tim Pengadaan menghubungi Perusahaan \d+/);
  assert.match(protectedText, /Orang \d+/);
  assert.match(protectedText, /\[EMAIL\]/);
});
