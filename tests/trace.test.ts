import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitSentences, traceProcess, roots } from '../lib/ai/trace';
import { analyzeProcess } from '../lib/validation/quality';
import { parseLlmProcessJson } from '../lib/ai/llmOutput';
import type { SOPProcessExtraction } from '../lib/types/process';
import { BOOK_SOP_CUTI_PROCESS } from './fixtures/bookSopCuti';

const SOP = `SOP Penerbitan Izin Usaha
1. Pemohon mengajukan berkas permohonan izin ke loket pelayanan.
2. Petugas Loket memeriksa kelengkapan administrasi berkas.
3. Jika dokumen lengkap, berkas diteruskan ke Kepala Seksi; jika tidak, berkas dikembalikan ke pemohon.
4. Kepala Dinas menandatangani surat izin.`;

test('sentences: title skipped, list markers stripped, clauses split on ";"', () => {
  const s = splitSentences(SOP);
  assert.equal(s[0].isStep, false, 'title');
  assert.equal(s[1].text, 'Pemohon mengajukan berkas permohonan izin ke loket pelayanan.');
  assert.equal(SOP.slice(s[1].start, s[1].end), s[1].text, 'offsets point into the original text');
  const clauses = s.filter((x) => x.text.toLowerCase().includes('jika'));
  assert.equal(clauses.length, 2);
});

test('sentences: table rows are one sentence each, header and separator are not steps', () => {
  const table = `SOP Dokumen
| No | Kegiatan | Pelaksana |
|---|---|---|
| 1 | Mengajukan berkas permohonan | Pemohon |
| 2 | Verifikasi kelengkapan berkas | Petugas Loket |`;
  const steps = splitSentences(table).filter((s) => s.isStep);
  assert.equal(steps.length, 2);
});

test('Indonesian affixes: memeriksa ~ periksa, menandatangani ~ tandatangan, diteruskan ~ teruskan', () => {
  assert.ok(roots('memeriksa').has('periksa'));
  assert.ok(roots('mengirimkan').has('kirim'));
  assert.ok(roots('diteruskan').has('terus'));
});

const process: SOPProcessExtraction = {
  processName: 'Izin',
  sopNarrative: SOP,
  elements: [
    { id: 'S', type: 'startEvent', name: 'Permohonan Diajukan', sourceText: 'Pemohon mengajukan berkas permohonan izin' },
    { id: 'T1', type: 'userTask', name: 'Ajukan Berkas Permohonan', actor: 'Pemohon', sourceText: 'Pemohon mengajukan berkas permohonan izin ke loket pelayanan' },
    { id: 'T2', type: 'userTask', name: 'Periksa Kelengkapan Berkas', actor: 'Petugas Loket' }, // no quote: name fallback
    { id: 'G', type: 'exclusiveGateway', name: 'Dokumen lengkap?', sourceText: 'Jika dokumen lengkap' },
    { id: 'T3', type: 'userTask', name: 'Kembalikan Berkas', actor: 'Petugas Loket', sourceText: 'berkas dikembalikan ke pemohon' },
    { id: 'T4', type: 'userTask', name: 'Arsipkan Berkas', actor: 'Petugas Loket', sourceText: '' }, // assumption
    { id: 'E', type: 'endEvent', name: 'Berkas Diteruskan' },
  ],
  flows: [
    { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
    { id: 'f2', sourceRef: 'T1', targetRef: 'T2' },
    { id: 'f3', sourceRef: 'T2', targetRef: 'G' },
    { id: 'f4', sourceRef: 'G', targetRef: 'E', condition: 'Lengkap' },
    { id: 'f5', sourceRef: 'G', targetRef: 'T3', condition: 'Tidak lengkap', isDefault: true },
    { id: 'f6', sourceRef: 'T3', targetRef: 'T4' },
    { id: 'f7', sourceRef: 'T4', targetRef: 'E' },
  ],
};

test('trace: quotes and names map to the right sentence; empty quote means assumption', () => {
  const t = traceProcess(process);
  const textOf = (id: string) => t.sentences[t.elementSentence[id]!].text;
  assert.match(textOf('T1'), /^Pemohon mengajukan/);
  assert.match(textOf('T2'), /memeriksa kelengkapan/, 'name fallback with affixes');
  assert.match(textOf('G'), /^Jika dokumen lengkap/);
  assert.match(textOf('T3'), /dikembalikan/);
  assert.equal(t.elementSentence['T4'], null);
  assert.deepEqual(t.inferredElementIds, ['T4']);
});

test('trace: coverage counts step sentences with at least one element', () => {
  const t = traceProcess(process);
  // 5 step sentences (title excluded); "Kepala Dinas menandatangani surat izin" is not modelled.
  assert.equal(t.coverage.steps, 5);
  assert.equal(t.coverage.covered, 4);
  assert.equal(t.coverage.percent, 80);
});

test('quality: an unmodelled SOP sentence goes to the AI, an assumption is shown to the user', () => {
  const report = analyzeProcess(process);
  const missing = report.issues.filter((i) => i.rule === 'sop-sentence-not-modeled');
  assert.equal(missing.length, 1);
  assert.match(missing[0].message, /menandatangani surat izin/);
  assert.equal(missing[0].fixableBy, 'ai');
  const assumption = report.issues.find((i) => i.rule === 'element-not-in-sop');
  assert.equal(assumption?.elementId, 'T4');
  assert.equal(assumption?.fixableBy, 'user');
  assert.equal(report.coverage?.percent, 80);
});

test('LLM output: clarification questions are kept (max 3) and linked to known elements', () => {
  const parsed = parseLlmProcessJson(
    JSON.stringify({
      processName: 'Izin',
      elements: process.elements,
      flows: process.flows,
      questions: [
        { question: 'Apa yang terjadi setelah berkas dikembalikan?', elementId: 'T4', options: ['Pemohon melengkapi', 'Proses berhenti'] },
        { question: 'Siapa yang mengarsipkan?', elementId: 'Unknown' },
        { question: '' },
        { question: 'Q3?' },
        { question: 'Q4?' },
      ],
    })
  )!;
  assert.equal(parsed.clarifications!.length, 3);
  assert.equal(parsed.clarifications![0].elementId, 'T4');
  assert.deepEqual(parsed.clarifications![0].options, ['Pemohon melengkapi', 'Proses berhenti']);
  assert.equal(parsed.clarifications![1].elementId, undefined);
});

test('trace: a decision with an empty quote still links when its question matches the SOP word for word', () => {
  const p = { ...process, elements: process.elements.map((e) => (e.id === 'G' ? { ...e, sourceText: '' } : e)) };
  const t = traceProcess(p);
  assert.notEqual(t.elementSentence['G'], null);
  const q = { ...process, elements: process.elements.map((e) => (e.id === 'G' ? { ...e, name: 'Nominal di atas 5 juta?', sourceText: '' } : e)) };
  assert.equal(traceProcess(q).elementSentence['G'], null);
});

test('trace: a chat change-history line is not a missing SOP step', async () => {
  const { traceProcess } = await import('../lib/ai/trace');
  const sop = 'SOP\n1. Pegawai mengajukan permohonan cuti.\nPerubahan: Ubah pelaksana langkah persetujuan menjadi Sekretaris Dinas.\nPerubahan: 1. Ubah pelaksana userTask \'Setujui\' dari Kepala Bagian menjadi Sekretaris Dinas (sesuaikan lane).';
  const process = {
    processName: 'P',
    elements: [{ id: 'T1', type: 'userTask', name: 'Ajukan permohonan cuti', actor: 'Pegawai', sourceText: 'Pegawai mengajukan permohonan cuti.' }],
    flows: [],
  } as any;
  const t = traceProcess(process, sop);
  assert.equal(t.coverage.percent, 100);
  assert.ok(t.sentences.filter((s) => /Ubah pelaksana/.test(s.text)).every((s) => !s.isStep));
});

test('sentences: non-procedural sections (Tujuan, Ruang Lingkup, Dasar Hukum) are excluded from steps', () => {
  const doc = `SOP Pengajuan Dana
1. Tujuan
Prosedur ini bertujuan untuk menertibkan pengajuan dana operasional.
2. Ruang Lingkup
Berlaku bagi seluruh unit kerja dan karyawan tetap.
3. Dasar Hukum
Peraturan Perusahaan Nomor 12 Tahun 2025 tentang Keuangan.
4. Matriks Ringkasan Alur dan Standar Waktu (SLA)
| Tahap | Aktivitas Utama | Aktor Pelaksana | Estimasi SLA |
| --- | --- | --- | --- |
| 1. Pengajuan | Mengisi form pengajuan dana operasional | Karyawan | 1 Hari Kerja |`;
  const steps = splitSentences(doc).filter((s) => s.isStep);
  assert.equal(steps.length, 1);
  assert.match(steps[0].text, /1\. Pengajuan/);
});

test('a book SOP: cover text, labels and page headers are not steps, and repeated steps count as covered', () => {
  const trace = traceProcess(BOOK_SOP_CUTI_PROCESS);
  assert.equal(trace.coverage.percent, 100);
  const notSteps = ['DINAS TANAMAN PANGAN,', 'NOMOR DOKUMEN NOMOR REVISI HALAMAN', 'Standar Operasional Prosedur (SOP)', 'FLOW CHART PENGAJUAN CUTI'];
  for (const text of notSteps) assert.ok(trace.sentences.filter((s) => s.text === text).every((s) => !s.isStep), text);
  assert.ok(trace.sentences.filter((s) => /^\| (PENGERTIAN|TUJUAN|KEBIJAKAN|PIHAK TERKAIT|LAMPIRAN) \|/.test(s.text)).every((s) => !s.isStep));
  const report = analyzeProcess(BOOK_SOP_CUTI_PROCESS);
  assert.equal(report.issues.filter((i) => i.rule === 'sop-sentence-not-modeled').length, 0);
});
