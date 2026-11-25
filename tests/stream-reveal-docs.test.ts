import { test } from 'node:test';
import assert from 'node:assert/strict';
import { revealOrder, revealStepMs } from '../lib/bpmn/reveal';
import { diffSopSentences, acceptedAssumptionLine } from '../lib/ai/sopSync';
import { readPipeline } from '../lib/api/ndjson';
import { respond } from '../lib/server/ndjson';
import { PipelineLog } from '../lib/ai/pipelineLog';
import { repairProcess } from '../lib/ai/repair';
import { traceProcess } from '../lib/ai/trace';
import type { SOPProcessExtraction } from '../lib/types/process';

test('drawing animation: start to end, each element followed by its outgoing flows', () => {
  const order = revealOrder([
    { id: 'End', kind: 'shape' },
    { id: 'T2', kind: 'shape' },
    { id: 'G', kind: 'shape' },
    { id: 'T1', kind: 'shape' },
    { id: 'Start', kind: 'shape', isStart: true },
    { id: 'Timer', kind: 'shape', host: 'T1' },
    { id: 'f1', kind: 'connection', source: 'Start', target: 'T1' },
    { id: 'f2', kind: 'connection', source: 'T1', target: 'G' },
    { id: 'f3', kind: 'connection', source: 'G', target: 'T2' },
    { id: 'f4', kind: 'connection', source: 'G', target: 'End' },
    { id: 'f5', kind: 'connection', source: 'T2', target: 'End' },
    { id: 'Orphan', kind: 'shape' },
  ]);
  assert.deepEqual(order, ['Start', 'f1', 'T1', 'f2', 'Timer', 'G', 'f3', 'f4', 'T2', 'f5', 'End', 'Orphan']);
  assert.ok(revealStepMs(10) <= 110 && revealStepMs(200) >= 25);
  assert.ok(revealStepMs(30) * 30 <= 2500);
});

test('docs sync: changed, added and removed sentences since the diagram was made', () => {
  const before = 'SOP Cuti\n1. Pegawai mengajukan cuti.\n2. Kepala Bagian menyetujui cuti.';
  assert.deepEqual(diffSopSentences(before, before), { added: [], removed: [] });
  assert.deepEqual(diffSopSentences(before, before.replace(/\n/g, '\n  ')), { added: [], removed: [] }, 'spacing alone is not a change');
  const after = 'SOP Cuti\n1. Pegawai mengajukan cuti melalui aplikasi.\n2. Kepala Bagian menyetujui cuti.\n3. Petugas mencatat cuti.';
  const d = diffSopSentences(before, after);
  assert.deepEqual(d.added, ['Pegawai mengajukan cuti melalui aplikasi.', 'Petugas mencatat cuti.']);
  assert.deepEqual(d.removed, ['Pegawai mengajukan cuti.']);
  assert.deepEqual(diffSopSentences(undefined, after), { added: [], removed: [] }, 'older diagrams without a stored SOP give no warning');
});

test('docs assumptions: an accepted assumption is traced to its new SOP line', () => {
  const sop = 'SOP\n1. Pegawai mengajukan cuti.';
  const line = acceptedAssumptionLine('Kirim notifikasi penolakan', 'Sistem');
  assert.equal(line, 'Klarifikasi: Langkah "Kirim notifikasi penolakan" oleh Sistem ditambahkan AI dan disetujui pemilik proses.');
  const process = {
    processName: 'Cuti',
    elements: [
      { id: 'T1', type: 'userTask', name: 'Ajukan cuti', sourceText: 'Pegawai mengajukan cuti.' },
      { id: 'T2', type: 'userTask', name: 'Kirim notifikasi penolakan', sourceText: '' },
    ],
    flows: [{ id: 'f', sourceRef: 'T1', targetRef: 'T2' }],
  } as unknown as SOPProcessExtraction;
  assert.deepEqual(traceProcess(process, sop).inferredElementIds, ['T2']);
  const accepted = { ...process, elements: process.elements.map((e) => (e.id === 'T2' ? { ...e, sourceText: line } : e)) };
  assert.deepEqual(traceProcess(accepted, `${sop}\n${line}`).inferredElementIds, []);
});

test('process log stream: lines arrive one by one, then the result', async () => {
  const log = new PipelineLog();
  log.log('input', 'naskah 10 kata');
  const res = await respond(log, true, async () => {
    log.log('model', 'm1 menjawab', 'ok');
    await new Promise((r) => setTimeout(r, 5));
    log.log('bpmnlint', '0 galat', 'ok');
    return { status: 200, body: { success: true } };
  });
  const seen: string[] = [];
  const result = await readPipeline(res, (e) => seen.push(`${e.stage}:${e.message}`));
  assert.deepEqual(seen, ['input:naskah 10 kata', 'model:m1 menjawab', 'bpmnlint:0 galat']);
  assert.deepEqual(result, { ok: true, status: 200, body: { success: true } });

  // A failed run is reported as not ok even though the stream itself is HTTP 200.
  const failed = await readPipeline(await respond(new PipelineLog(), true, async () => ({ status: 499, body: { error: 'Dihentikan' } })));
  assert.equal(failed.ok, false);
  assert.equal(failed.status, 499);
  // Without stream the log is part of the JSON body.
  const plain = await readPipeline(await respond(log, false, async () => ({ status: 200, body: { x: 1 } })));
  assert.equal(plain.body.x, 1);
  assert.ok(Array.isArray(plain.body.log));
});

test('self-repair reports each round and each repair request as it happens', async () => {
  const broken = {
    processName: 'P',
    elements: [
      { id: 'S', type: 'startEvent', name: 'Mulai' },
      { id: 'G', type: 'exclusiveGateway', name: 'Berkas lengkap?' },
      { id: 'A', type: 'userTask', name: 'Proses berkas', actor: 'Petugas' },
      { id: 'B', type: 'userTask', name: 'Kembalikan berkas', actor: 'Petugas' },
      { id: 'E', type: 'endEvent', name: 'Selesai' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'G' },
      { id: 'f2', sourceRef: 'G', targetRef: 'A' },
      { id: 'f3', sourceRef: 'G', targetRef: 'B' },
      { id: 'f4', sourceRef: 'A', targetRef: 'E' },
      { id: 'f5', sourceRef: 'B', targetRef: 'E' },
    ],
  } as unknown as SOPProcessExtraction;
  const events: string[] = [];
  await repairProcess(broken, async () => null, {
    maxRepairs: 1,
    onRound: (r) => events.push(`round ${r.round} ${r.kind}`),
    onRepairStart: (round, findings) => events.push(`repair ${round} (${findings})`),
  });
  assert.equal(events[0], 'round 0 extract');
  assert.match(events[1] || '', /^repair 1 \(\d+\)$/, 'the conditionless gateway is sent to the AI');
});

test('docs changes: a sentence already in the SOP is added without extending the SOP text', async () => {
  const { refineWithInstruction } = await import('../lib/ai/refine');
  const sop = 'SOP\n1. Staf mengajukan permintaan.\n2. Kepala Subbagian melaporkan pemakaian setiap bulan.';
  const base = {
    processName: 'P',
    sopNarrative: sop,
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permintaan diterima' },
      { id: 'T1', type: 'userTask', name: 'Ajukan permintaan', actor: 'Staf', sourceText: 'Staf mengajukan permintaan.' },
      { id: 'E', type: 'endEvent', name: 'Selesai' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'E' },
    ],
  } as unknown as SOPProcessExtraction;
  const answer = JSON.stringify({
    ...base,
    elements: [
      ...base.elements.slice(0, 2),
      { id: 'T2', type: 'userTask', name: 'Laporkan pemakaian', actor: 'Kepala Subbagian', sourceText: 'Kepala Subbagian melaporkan pemakaian setiap bulan.' },
      base.elements[2],
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'T2' },
      { id: 'f3', sourceRef: 'T2', targetRef: 'E' },
    ],
    questions: [],
  });
  const prompts: string[] = [];
  const llm = async (messages: Array<{ content: string }>) => {
    prompts.push(messages[0].content);
    return answer;
  };
  const kept = await refineWithInstruction(base, 'Tambahkan langkah pelaporan', llm, sop, { sourceText: 'Kepala Subbagian melaporkan pemakaian setiap bulan.' });
  assert.equal(kept.narrative, sop, 'the SOP is not extended');
  assert.match(prompts[0], /"sourceText": "Kepala Subbagian melaporkan pemakaian setiap bulan\."/);
  assert.equal(traceProcess(kept.process!, kept.narrative).coverage.percent, 100);

  const recorded = await refineWithInstruction(base, 'Tambahkan langkah pelaporan', llm, sop);
  assert.match(recorded.narrative, /\nPerubahan: Tambahkan langkah pelaporan$/, 'chat changes are still recorded in the SOP');
});
