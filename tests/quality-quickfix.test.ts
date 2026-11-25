import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asQuestion, nameWithoutActor, quickFixFor } from '../lib/validation/quickFix';
import { analyzeProcess } from '../lib/validation/quality';
import type { SOPProcessExtraction } from '../lib/types/process';

test('standard names: task without its actor, decision as a question', () => {
  assert.equal(nameWithoutActor('Staf mengajukan permintaan alat tulis', 'Staf'), 'Ajukan Permintaan Alat Tulis');
  assert.equal(nameWithoutActor('Kepala Bagian memeriksa berkas', 'Kepala Bagian'), 'Periksa Berkas');
  assert.equal(nameWithoutActor('Petugas mengirim surat izin', 'Petugas'), 'Kirim Surat Izin');
  assert.equal(nameWithoutActor('Petugas menyiapkan barang', 'Petugas'), 'Siapkan Barang');
  assert.equal(nameWithoutActor('Staf mengajukan', 'Staf'), null, 'no object left');
  assert.equal(asQuestion('Cek kelengkapan berkas'), 'Kelengkapan berkas?');
  assert.equal(asQuestion('Sisa cuti cukup'), 'Sisa cuti cukup?');
  assert.equal(asQuestion('Keputusan'), null, 'too generic: needs the AI or the user');
});

test('quick fixes remove the finding they target', () => {
  const p = {
    processName: 'P',
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permintaan diterima', actor: 'Staf' },
      { id: 'T', type: 'userTask', name: 'Staf mengajukan permintaan', actor: 'Staf' },
      { id: 'G', type: 'exclusiveGateway', name: 'Cek stok barang' },
      { id: 'A', type: 'userTask', name: 'Siapkan barang', actor: 'Gudang' },
      { id: 'B', type: 'userTask', name: 'Pesan barang', actor: 'Gudang' },
      { id: 'E', type: 'endEvent', name: 'Barang diserahkan', actor: 'Gudang' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T' },
      { id: 'f2', sourceRef: 'T', targetRef: 'G' },
      { id: 'f3', sourceRef: 'G', targetRef: 'A', condition: 'Opsi 1' },
      { id: 'f4', sourceRef: 'G', targetRef: 'B', isDefault: true },
      { id: 'f5', sourceRef: 'A', targetRef: 'E' },
      { id: 'f6', sourceRef: 'B', targetRef: 'E' },
    ],
  } as unknown as SOPProcessExtraction;
  let current = p;
  for (const rule of ['task-name-without-actor', 'gateway-question-label', 'xor-gateway-has-condition']) {
    const issue = analyzeProcess(current).issues.find((i) => i.rule === rule);
    assert.ok(issue, `${rule} is found first`);
    const fix = quickFixFor(current, issue!);
    assert.ok(fix, `${rule} has a standard fix`);
    current = fix!.apply(current);
    assert.equal(analyzeProcess(current).issues.filter((i) => i.rule === rule).length, 0, `${rule} is gone after "${fix!.label}"`);
  }
  assert.equal(current.elements.find((e) => e.id === 'T')!.name, 'Ajukan Permintaan');
  assert.equal(current.elements.find((e) => e.id === 'G')!.name, 'Stok barang?');
});

test('an SOP sentence already drawn but not linked is linked, not drawn twice; questions are not steps', () => {
  const sop = 'SOP ATK\n1. Staf mengajukan permintaan alat tulis.\nKlarifikasi: Apa yang harus dilakukan jika permintaan ditolak?\nJawaban: Staf merevisi permohonan ulang';
  const p = {
    processName: 'ATK',
    sopNarrative: sop,
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permintaan diterima', actor: 'Staf' },
      { id: 'T1', type: 'userTask', name: 'Ajukan permintaan alat tulis', actor: 'Staf', sourceText: 'Staf mengajukan permintaan alat tulis.' },
      { id: 'T2', type: 'userTask', name: 'Revisi Permohonan', actor: 'Staf', sourceText: 'Langkah tambahan dari AI.' },
      { id: 'E', type: 'endEvent', name: 'Selesai', actor: 'Staf' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'T2' },
      { id: 'f3', sourceRef: 'T2', targetRef: 'E' },
    ],
  } as unknown as SOPProcessExtraction;
  const report = analyzeProcess(p);
  const missing = report.issues.filter((i) => i.rule === 'sop-sentence-not-modeled');
  assert.equal(missing.length, 1, 'the question line is not reported as a missing step');
  const fix = quickFixFor(p, missing[0])!;
  assert.equal(fix.label, 'Hubungkan ke langkah "Revisi Permohonan"');
  const after = analyzeProcess(fix.apply(p));
  assert.equal(after.issues.filter((i) => i.rule === 'sop-sentence-not-modeled' || i.rule === 'element-not-in-sop').length, 0);
  assert.equal(after.coverage?.percent, 100);
  // The same link from the other side (the element looked like an AI assumption).
  const assumed = report.issues.find((i) => i.rule === 'element-not-in-sop' && i.elementId === 'T2');
  if (assumed) assert.match(quickFixFor(p, assumed)!.label, /^Hubungkan ke kalimat SOP "Jawaban: Staf merevisi permohonan ulang"/);
});

test('a step whose quote was replaced by a clarification answer is linked back to its SOP sentence', () => {
  const line = 'Klarifikasi: Bagaimana dokumen diarsipkan? Jawaban: Secara fisik dan digital';
  const sop = `SOP Resign\n1. Karyawan mengajukan permohonan resign.\n2. Atasan Langsung mengarsipkan dokumen permohonan resign karyawan.\n${line}`;
  const p = {
    processName: 'Resign',
    sopNarrative: sop,
    clarifications: [{ id: 'Q1', question: 'Bagaimana dokumen diarsipkan?', answer: 'Secara fisik dan digital', elementId: 'T7' }],
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permohonan diterima', actor: 'Karyawan' },
      { id: 'T1', type: 'userTask', name: 'Ajukan permohonan resign', actor: 'Karyawan', sourceText: 'Karyawan mengajukan permohonan resign.' },
      { id: 'T7', type: 'userTask', name: 'Mengarsipkan Dokumen Secara Fisik dan Digital', actor: 'Atasan Langsung', sourceText: line },
      { id: 'E', type: 'endEvent', name: 'Dokumen diarsipkan', actor: 'Atasan Langsung' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'T7' },
      { id: 'f3', sourceRef: 'T7', targetRef: 'E' },
    ],
  } as unknown as SOPProcessExtraction;
  const issue = analyzeProcess(p).issues.find((i) => i.rule === 'sop-sentence-not-modeled')!;
  const fix = quickFixFor(p, issue)!;
  assert.equal(fix.label, 'Hubungkan ke langkah "Mengarsipkan Dokumen Secara Fisik dan Digital"');
  assert.equal(analyzeProcess(fix.apply(p)).issues.filter((i) => i.rule === 'sop-sentence-not-modeled').length, 0);
});
