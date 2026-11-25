import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, choicesAt, currentStep, narrate, startRun, summarizeRun } from '../lib/simulation/narrate';
import { prepareProcess } from '../lib/bpmn/executable';
import type { SOPProcessExtraction } from '../lib/types/process';

const cuti = () =>
  prepareProcess({
    processName: 'Pengajuan Cuti',
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permohonan diterima', actor: 'Pegawai' },
      { id: 'T1', type: 'userTask', name: 'Periksa sisa cuti', actor: 'Kepala Subbagian Umum', slaDuration: '1 hari kerja', sourceText: 'Kepala Subbagian Umum memeriksa sisa cuti.' },
      { id: 'G', type: 'exclusiveGateway', name: 'Sisa cuti cukup?' },
      { id: 'P', type: 'parallelGateway', name: '' },
      { id: 'T2', type: 'userTask', name: 'Catat cuti', actor: 'Petugas Kepegawaian' },
      { id: 'T3', type: 'serviceTask', name: 'Kirim notifikasi', actor: 'Sistem' },
      { id: 'J', type: 'parallelGateway', name: '' },
      { id: 'E1', type: 'endEvent', name: 'Cuti disetujui' },
      { id: 'E2', type: 'endEvent', name: 'Permohonan ditolak' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'G' },
      { id: 'f3', sourceRef: 'G', targetRef: 'P', condition: 'Cukup' },
      { id: 'f4', sourceRef: 'G', targetRef: 'E2', condition: 'Tidak cukup' },
      { id: 'f5', sourceRef: 'P', targetRef: 'T2' },
      { id: 'f6', sourceRef: 'P', targetRef: 'T3' },
      { id: 'f7', sourceRef: 'T2', targetRef: 'J' },
      { id: 'f8', sourceRef: 'T3', targetRef: 'J' },
      { id: 'f9', sourceRef: 'J', targetRef: 'E1' },
    ],
  } as unknown as SOPProcessExtraction);

test('simulation: decision branches, parallel split and join, then the end', () => {
  const p = cuti();
  let run = startRun(p);
  assert.equal(currentStep(run), 'S');
  run = advance(p, run);
  run = advance(p, run);
  assert.equal(currentStep(run), 'G');
  const choices = choicesAt(p, run);
  assert.deepEqual(choices.map((c) => c.label), ['Cukup', 'Tidak cukup']);
  assert.match(choices[0].expression, /^\$\{\w+ == 'cukup'\}$/);
  assert.equal(choices[1].isDefault, true);
  run = advance(p, run, choices[0].flowId);
  assert.equal(currentStep(run), 'P');
  run = advance(p, run);
  assert.deepEqual(run.queue, ['T2', 'T3'], 'both branches are queued');
  run = advance(p, run);
  assert.deepEqual(run.queue, ['T3'], 'the join waits for the second branch');
  run = advance(p, run);
  assert.deepEqual(run.queue, ['J']);
  run = advance(p, run);
  run = advance(p, run);
  assert.equal(run.done, true);
  assert.deepEqual(run.visited, ['S', 'T1', 'G', 'P', 'T2', 'T3', 'J', 'E1']);
  const sum = summarizeRun(p, run);
  assert.equal(sum.steps, 3);
  assert.deepEqual(sum.positions, ['Kepala Subbagian Umum', 'Petugas Kepegawaian', 'Sistem']);
  assert.equal(sum.minutes, 1440);
  assert.equal(sum.withoutSla, 1);
});

test('simulation: narration comes from the diagram (position, deadline, decision form, SOP quote)', () => {
  const p = cuti();
  const t1 = narrate(p, 'T1');
  assert.equal(t1.who, 'Kepala Subbagian Umum');
  assert.match(t1.text, /Kepala Subbagian Umum mengerjakan langkah "Periksa sisa cuti"/);
  assert.match(t1.text, /Batas waktunya 1 hari kerja/);
  assert.match(t1.text, /mengisi "Sisa cuti cukup\?" \(Cukup \/ Tidak cukup\)/);
  assert.equal(t1.quote, 'Kepala Subbagian Umum memeriksa sisa cuti.');
  assert.match(narrate(p, 'T2').text, /belum punya batas waktu/);
  assert.match(narrate(p, 'G').text, /^Titik keputusan: Sisa cuti cukup\?/);
  assert.match(narrate(p, 'P').text, /"Catat cuti" dan "Kirim notifikasi" berjalan bersamaan/);
  assert.match(narrate(p, 'E2').text, /^Proses selesai: permohonan ditolak\./);
});
