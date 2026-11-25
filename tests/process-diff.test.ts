import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffProcess, diffSummary, isEmptyDiff } from '../lib/bpmn/diff';
import type { SOPProcessExtraction } from '../lib/types/process';

const base = (): SOPProcessExtraction =>
  ({
    processName: 'Izin',
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permohonan diterima' },
      { id: 'T1', type: 'userTask', name: 'Periksa berkas', actor: 'Staf' },
      { id: 'T2', type: 'userTask', name: 'Arsipkan manual', actor: 'Staf' },
      { id: 'E', type: 'endEvent', name: 'Selesai' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'T2' },
      { id: 'f3', sourceRef: 'T2', targetRef: 'E' },
    ],
  }) as unknown as SOPProcessExtraction;

test('diff: added, removed and changed elements, rewired flows', () => {
  const after = {
    ...base(),
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permohonan diterima' },
      { id: 'T1', type: 'userTask', name: 'Periksa berkas', actor: 'Kepala Seksi', slaDuration: '2 hari' },
      { id: 'G', type: 'exclusiveGateway', name: 'Berkas lengkap?' },
      { id: 'T3', type: 'userTask', name: 'Kembalikan berkas', actor: 'Staf' },
      { id: 'E', type: 'endEvent', name: 'Selesai' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'g1', sourceRef: 'T1', targetRef: 'G' },
      { id: 'g2', sourceRef: 'G', targetRef: 'E', condition: 'Lengkap' },
      { id: 'g3', sourceRef: 'G', targetRef: 'T3', condition: 'Tidak' },
      { id: 'g4', sourceRef: 'T3', targetRef: 'E' },
    ],
  } as unknown as SOPProcessExtraction;
  const d = diffProcess(base(), after);
  assert.deepEqual(d.added.map((x) => x.id), ['G', 'T3']);
  assert.deepEqual(d.removed.map((x) => x.id), ['T2']);
  assert.deepEqual(d.changed, [{ id: 'T1', name: 'Periksa berkas', type: 'userTask', changes: ['pelaksana: Staf → Kepala Seksi', 'batas waktu ditambahkan: 2 hari'] }]);
  assert.deepEqual(d.flowsAdded, ['g1', 'g2', 'g3', 'g4']);
  assert.deepEqual(d.flowsRemoved, ['f2', 'f3']);
  assert.equal(diffSummary(d), '+2 ditambah, ~1 diubah, −1 dihapus, 6 alur disambung ulang');
});

test('diff: a new id with the same name and type is the same element; structural joins are ignored', () => {
  const after = {
    ...base(),
    elements: [
      ...base().elements.map((e) => (e.id === 'T1' ? { ...e, id: 'Task_Periksa' } : e)),
      { id: 'Gateway_Join_1', type: 'exclusiveGateway', name: '' },
    ],
    flows: [
      { id: 'x1', sourceRef: 'S', targetRef: 'Task_Periksa' },
      { id: 'x2', sourceRef: 'Task_Periksa', targetRef: 'T2' },
      { id: 'f3', sourceRef: 'T2', targetRef: 'E' },
    ],
  } as unknown as SOPProcessExtraction;
  const d = diffProcess(base(), after);
  assert.ok(isEmptyDiff(d), JSON.stringify(d));
  assert.equal(diffSummary(d), 'tidak ada perubahan pada diagram');
});

test('diff is kept in chat history and malformed stored diffs are dropped', async () => {
  const { toStoredChat, fromStoredChat } = await import('../lib/chat/history');
  const { sanitizeDiff } = await import('../lib/bpmn/diff');
  const diff = { added: [{ id: 'G', name: 'Berkas lengkap?', type: 'exclusiveGateway' }], removed: [], changed: [{ id: 'T1', name: 'Periksa', type: 'userTask', changes: ['pelaksana: A → B'] }], flowsAdded: ['g1'], flowsRemoved: [] };
  const stored = JSON.parse(JSON.stringify(toStoredChat([{ id: 'a1', sender: 'assistant', content: 'ok', timestamp: '', diff }])));
  assert.deepEqual(fromStoredChat(stored)[0].diff, diff);
  assert.equal(sanitizeDiff({ added: 'x' }), null);
  assert.equal(fromStoredChat([{ id: 'u', sender: 'user', content: 'x', diff }])[0].diff, undefined, 'only assistant results carry a diff');
});
