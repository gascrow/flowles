import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refineWithAnswer, clarificationLine } from '../lib/ai/refine';
import type { LlmCall, LlmMessage } from '../lib/ai/repair';
import type { SOPProcessExtraction } from '../lib/types/process';
import { traceProcess } from '../lib/ai/trace';

const SOP = `SOP Pengadaan
1. Staf mengisi formulir permintaan barang.
2. Direktur Keuangan meninjau permintaan.
3. Jika disetujui, Procurement membuat purchase order.`;

const before: SOPProcessExtraction = {
  processName: 'Pengadaan',
  sopNarrative: SOP,
  elements: [
    { id: 'S', type: 'startEvent', name: 'Kebutuhan Barang Muncul', actor: 'Staf' },
    { id: 'T1', type: 'userTask', name: 'Isi Formulir Permintaan', actor: 'Staf', sourceText: 'Staf mengisi formulir permintaan barang' },
    { id: 'T2', type: 'userTask', name: 'Tinjau Permintaan', actor: 'Direktur Keuangan', sourceText: 'Direktur Keuangan meninjau permintaan' },
    { id: 'G', type: 'exclusiveGateway', name: 'Permintaan disetujui?', actor: 'Direktur Keuangan', sourceText: 'Jika disetujui' },
    { id: 'T3', type: 'userTask', name: 'Buat Purchase Order', actor: 'Procurement', sourceText: 'Procurement membuat purchase order' },
    { id: 'E1', type: 'endEvent', name: 'Purchase Order Dibuat', actor: 'Procurement' },
    { id: 'E2', type: 'endEvent', name: 'Permintaan Ditolak', actor: 'Direktur Keuangan', sourceText: '' },
  ],
  flows: [
    { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
    { id: 'f2', sourceRef: 'T1', targetRef: 'T2' },
    { id: 'f3', sourceRef: 'T2', targetRef: 'G' },
    { id: 'f4', sourceRef: 'G', targetRef: 'T3', condition: 'Disetujui' },
    { id: 'f5', sourceRef: 'G', targetRef: 'E2', condition: 'Ditolak', isDefault: true },
    { id: 'f6', sourceRef: 'T3', targetRef: 'E1' },
  ],
  clarifications: [
    { id: 'Q1', question: 'Apa yang terjadi jika permintaan ditolak?', elementId: 'E2', options: ['Staf diberi notifikasi', 'Dikembalikan ke staf'] },
    { id: 'Q2', question: 'Berapa lama batas waktu peninjauan?' },
  ],
};

const answer = 'Staf diberi notifikasi penolakan';
const line = clarificationLine('Apa yang terjadi jika permintaan ditolak?', answer);

const after = {
  processName: 'Pengadaan',
  elements: [
    ...before.elements.filter((e) => e.id !== 'E2'),
    { id: 'T4', type: 'serviceTask', name: 'Kirim Notifikasi Penolakan', actor: 'Sistem', sourceText: line },
    { id: 'E2', type: 'endEvent', name: 'Permintaan Ditolak', actor: 'Sistem', sourceText: line },
  ],
  flows: [
    ...before.flows.filter((f) => f.id !== 'f5'),
    { id: 'f5', sourceRef: 'G', targetRef: 'T4', condition: 'Ditolak', isDefault: true },
    { id: 'f7', sourceRef: 'T4', targetRef: 'E2' },
  ],
  questions: [{ question: 'Melalui kanal apa notifikasi dikirim?', options: ['Email', 'Aplikasi'] }],
};

function scripted(answers: string[]): LlmCall & { prompts: LlmMessage[][] } {
  const prompts: LlmMessage[][] = [];
  const fn = (async (m: LlmMessage[]) => {
    prompts.push(m);
    return answers.shift() ?? null;
  }) as LlmCall & { prompts: LlmMessage[][] };
  fn.prompts = prompts;
  return fn;
}

test('refine: the answer is appended to the SOP, sent to the model, and the diagram is updated', async () => {
  const llm = scripted([JSON.stringify(after)]);
  const result = await refineWithAnswer(before, before.clarifications![0], answer, llm);
  assert.ok(result.process);
  assert.ok(result.narrative.endsWith(line));
  assert.match(llm.prompts[0][0].content, /JAWABAN PEMILIK PROSES: Staf diberi notifikasi penolakan/);
  assert.ok(result.process!.elements.some((e) => e.id === 'T4'));
});

test('refine: the question is marked answered, other open questions stay, new ones are added', async () => {
  const result = await refineWithAnswer(before, before.clarifications![0], answer, scripted([JSON.stringify(after)]));
  const qs = result.process!.clarifications!;
  assert.equal(qs.find((q) => q.id === 'Q1')!.answer, answer);
  assert.equal(qs.find((q) => q.id === 'Q2')!.answer, undefined);
  assert.equal(qs.length, 3);
  assert.match(qs[2].question, /kanal/);
});

test('refine: elements added from the answer trace back to the clarification line in the SOP', async () => {
  const result = await refineWithAnswer(before, before.clarifications![0], answer, scripted([JSON.stringify(after)]));
  const t = traceProcess(result.process!, result.narrative);
  const idx = t.elementSentence['T4'];
  assert.notEqual(idx, null);
  assert.match(t.sentences[idx!].text, /^Klarifikasi:/);
  assert.ok(!t.inferredElementIds.includes('T4'));
});

test('refine: an unusable model answer leaves the SOP and diagram unchanged', async () => {
  const result = await refineWithAnswer(before, before.clarifications![0], answer, scripted(['bukan json']));
  assert.equal(result.process, null);
  assert.equal(result.narrative, SOP);
  assert.match(result.error!, /tidak dapat dipakai/);
});

test('answering a clarification that only renames a step keeps the SOP coverage and score', async () => {
  const { keepTrace, clarificationLine } = await import('../lib/ai/refine');
  const { traceProcess } = await import('../lib/ai/trace');
  const { analyzeProcess } = await import('../lib/validation/quality');
  const sop0 = 'SOP Cuti\n1. Pegawai mengajukan permohonan cuti.\n2. Kepala Bagian memeriksa permohonan.';
  const before: any = {
    processName: 'Cuti',
    sopNarrative: sop0,
    clarifications: [{ id: 'Q1', question: 'Apa nama resmi langkah pemeriksaan?', elementId: 'T2' }],
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permohonan diterima', actor: 'Pegawai' },
      { id: 'T1', type: 'userTask', name: 'Ajukan permohonan cuti', actor: 'Pegawai', sourceText: 'Pegawai mengajukan permohonan cuti.' },
      { id: 'T2', type: 'userTask', name: 'Periksa permohonan', actor: 'Kepala Bagian', sourceText: 'Kepala Bagian memeriksa permohonan.' },
      { id: 'E', type: 'endEvent', name: 'Permohonan diproses', actor: 'Kepala Bagian' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'T2' },
      { id: 'f3', sourceRef: 'T2', targetRef: 'E' },
    ],
  };
  const line = clarificationLine(before.clarifications[0].question, 'Verifikasi kelengkapan permohonan');
  const sop1 = `${sop0}\n${line}`;
  // The model renamed T2 and (wrongly) replaced its quote with the clarification line.
  const fromModel = {
    ...before,
    clarifications: [{ ...before.clarifications[0], answer: 'Verifikasi kelengkapan permohonan' }],
    elements: before.elements.map((e: any) => (e.id === 'T2' ? { ...e, name: 'Verifikasi kelengkapan permohonan', sourceText: line } : e)),
  };
  const fixed = keepTrace(before, fromModel, sop1);
  assert.equal(fixed.elements.find((e: any) => e.id === 'T2')!.sourceText, 'Kepala Bagian memeriksa permohonan.', 'the original sentence stays traced');
  const trace = traceProcess({ ...fixed, sopNarrative: sop1 }, sop1);
  assert.equal(trace.coverage.percent, 100, 'the clarification line is covered by the element it was about');
  const report = analyzeProcess({ ...fixed, sopNarrative: sop1 });
  assert.equal(report.issues.filter((i) => i.rule === 'sop-sentence-not-modeled').length, 0);
});
