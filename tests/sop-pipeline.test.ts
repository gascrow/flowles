import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDynamicSopNarrative } from '../lib/ai/dynamicParser';
import { parseLlmProcessJson } from '../lib/ai/llmOutput';
import { parseSopNarrativeToProcess } from '../lib/mock/sampleSop';

test('local parser keeps the first word (actor) and turns "Jika ..." into a gateway', () => {
  const result = parseDynamicSopNarrative(
    'Karyawan mengajukan cuti. Jika disetujui, HRD mencatat cuti di sistem.'
  );
  const tasks = result.elements.filter((e) => e.type === 'userTask');
  assert.ok(tasks[0].name.startsWith('Karyawan'), `first task was "${tasks[0].name}"`);
  assert.equal(tasks[0].actor, 'Karyawan');
  assert.equal(result.elements.filter((e) => e.type === 'exclusiveGateway').length, 1);
});

test('local parser strips list markers only', () => {
  const result = parseDynamicSopNarrative('SOP Cuti\n1. Manajer memeriksa pengajuan\n- Staf mengarsipkan dokumen');
  const names = result.elements.filter((e) => e.type === 'userTask').map((e) => e.name);
  assert.deepEqual(names, ['Manajer memeriksa pengajuan', 'Staf mengarsipkan dokumen']);
});

const graph = {
  processName: 'Cuti',
  elements: [
    { id: 'S', type: 'startEvent', name: 'Mulai' },
    { id: 'T', type: 'userTask', name: 'Ajukan' },
    { id: 'E', type: 'endEvent', name: 'Selesai' },
  ],
  flows: [
    { id: 'F1', sourceRef: 'S', targetRef: 'T' },
    { id: 'F2', sourceRef: 'T', targetRef: 'E' },
  ],
};

test('LLM output wrapped in ```json fences is accepted', () => {
  const parsed = parseLlmProcessJson('```json\n' + JSON.stringify(graph) + '\n```');
  assert.equal(parsed?.elements.length, 3);
});

test('LLM output with a flow to an unknown element keeps the graph and drops that flow', () => {
  const broken = { ...graph, flows: [...graph.flows, { id: 'F3', sourceRef: 'T', targetRef: 'Missing' }] };
  const parsed = parseLlmProcessJson(JSON.stringify(broken));
  assert.deepEqual(parsed?.flows.map((f) => f.id), ['F1', 'F2']);
});

test('LLM output that is not JSON is rejected', () => {
  assert.equal(parseLlmProcessJson('Maaf, saya tidak bisa.'), null);
});

test('tabular SOP AP PermenPAN-RB is parsed into structured tasks and actors', () => {
  const tableText = `SOP Pelayanan Perizinan
| No | Kegiatan | Pelaksana | Waktu | Output |
|---|---|---|---|---|
| 1 | Mengajukan berkas izin | Pemohon | 15 menit | Berkas |
| 2 | Verifikasi kelengkapan berkas | Petugas Loket | 30 menit | Tanda Terima |
| 3 | Validasi dan terbitkan izin | Kepala Dinas | 1 hari | Sertifikat Izin |`;
  const result = parseDynamicSopNarrative(tableText);
  assert.equal(result.processName, 'Pelayanan Perizinan');
  const tasks = result.elements.filter((e) => e.type === 'userTask');
  assert.equal(tasks.length, 3);
  assert.equal(tasks[0].actor, 'Pemohon');
  assert.equal(tasks[1].actor, 'Petugas Loket');
  assert.equal(tasks[2].actor, 'Kepala Dinas');
  assert.equal(tasks[0].slaDuration, '15 menit');
  assert.equal(tasks[1].description, 'Output: Tanda Terima');
});

test('parseSopNarrativeToProcess throws API error instead of falling back to local parser', async () => {
  const prevWindow = (globalThis as any).window;
  const prevFetch = globalThis.fetch;
  (globalThis as any).window = {};
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: 'Model AI timeout.' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    })) as typeof fetch;

  try {
    await assert.rejects(() => parseSopNarrativeToProcess('Karyawan mengajukan cuti.'), /Model AI timeout\./);
  } finally {
    (globalThis as any).window = prevWindow;
    globalThis.fetch = prevFetch;
  }
});
