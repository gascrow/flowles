import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toStoredChat, fromStoredChat, relativeTime, MAX_STORED_MESSAGES } from '../lib/chat/history';
import type { ChatMessage, SOPProcessExtraction } from '../lib/types/process';

const process = {
  processName: 'Izin',
  elements: [
    { id: 'a', type: 'startEvent', name: 'Mulai' },
    { id: 'b', type: 'userTask', name: 'Periksa berkas' },
    { id: 'c', type: 'endEvent', name: 'Selesai' },
  ],
  flows: [
    { id: 'f1', sourceRef: 'a', targetRef: 'b' },
    { id: 'f2', sourceRef: 'b', targetRef: 'c' },
  ],
} as unknown as SOPProcessExtraction;

test('chat history: result messages keep counts, not the full process data', () => {
  const messages: ChatMessage[] = [
    { id: '1', sender: 'user', content: 'SOP izin', timestamp: '10:00' },
    { id: '2', sender: 'assistant', content: 'Diagram dibuat', timestamp: '10:01', status: 'success', processData: process },
    { id: '3', sender: 'assistant', content: 'sedang...', timestamp: '10:01', status: 'extracting' },
  ];
  const stored = toStoredChat(messages);
  assert.equal(stored.length, 2, 'in-progress messages are not stored');
  assert.deepEqual(stored[1], { id: '2', sender: 'assistant', content: 'Diagram dibuat', timestamp: '10:01', status: 'success', summary: { elements: 3, flows: 2 } });
  assert.ok(!('processData' in stored[1]));

  const restored = fromStoredChat(JSON.parse(JSON.stringify(stored)));
  assert.equal(restored.length, 2);
  assert.deepEqual(restored[1].summary, { elements: 3, flows: 2 });
  // Saving a restored chat again gives the same data (no rewrite when nothing changed).
  assert.deepEqual(toStoredChat(restored), stored);
});

test('chat history: malformed stored data is skipped, not trusted', () => {
  assert.deepEqual(fromStoredChat(null), []);
  assert.deepEqual(fromStoredChat({ id: 'x' }), []);
  const restored = fromStoredChat([
    { id: 'ok', sender: 'user', content: 'halo', timestamp: '09:00' },
    { id: 'bad-sender', sender: 'admin', content: 'x' },
    { id: 42, sender: 'user', content: 'x' },
    { id: 'no-content', sender: 'assistant' },
    { id: 'odd', sender: 'assistant', content: 'y', status: 'hacked', summary: { elements: 'many', flows: 1 } },
    'string',
  ]);
  assert.deepEqual(restored.map((m) => m.id), ['ok', 'odd']);
  assert.equal(restored[1].status, undefined);
  assert.equal(restored[1].summary, undefined);
});

test('chat history: only the newest messages are kept within the backend limit', () => {
  const many: ChatMessage[] = Array.from({ length: MAX_STORED_MESSAGES + 20 }, (_, i) => ({
    id: String(i),
    sender: 'user',
    content: `pesan ${i}`,
    timestamp: '',
  }));
  const stored = toStoredChat(many);
  assert.equal(stored.length, MAX_STORED_MESSAGES);
  assert.equal(stored[0].id, '20');
});

test('chat history: relative time for the Riwayat list', () => {
  const now = Date.UTC(2026, 10, 23, 12, 0);
  assert.equal(relativeTime(now - 20_000, now), 'baru saja');
  assert.equal(relativeTime(now - 5 * 60_000, now), '5 menit lalu');
  assert.equal(relativeTime(now - 3 * 3_600_000, now), '3 jam lalu');
  assert.equal(relativeTime(now - 26 * 3_600_000, now), 'kemarin');
  assert.equal(relativeTime(now - 3 * 86_400_000, now), '3 hari lalu');
});
