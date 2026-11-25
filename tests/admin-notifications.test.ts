import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAdminNotifications } from '../lib/server/adminNotifications';
import { recordAiEvent, recentAiEvents } from '../lib/server/aiEvents';

test('pending accounts and missing AI config become action items; standing items come first', () => {
  const list = buildAdminNotifications({
    pendingUsers: [
      { id: 'u1', name: 'Rina', email: 'rina@contoh.go.id', created_at: 1_790_000_000 },
      { id: 'u2', email: 'budi@contoh.co.id', created_at: 1_790_000_500 },
    ],
    aiConfigured: false,
    aiEvents: [],
  });
  assert.deepEqual(list.map((n) => n.kind), ['ai-not-configured', 'pending-user', 'pending-user']);
  assert.equal(list[1].id, 'pending-u2', 'newest pending account first');
  assert.equal(list[1].at, 1_790_000_500_000, 'epoch seconds converted to ms');
  assert.match(list[2].message, /Rina \(rina@contoh\.go\.id\)/);
  assert.equal(list[1].href, '/admin/users');
});

test('AI events are grouped per kind and model, with a count and the latest time', () => {
  const list = buildAdminNotifications({
    pendingUsers: [],
    aiConfigured: true,
    aiEvents: [
      { kind: 'exhausted', model: 'models/gemini-3.5-flash', detail: 'quota', at: 1000 },
      { kind: 'exhausted', model: 'models/gemini-3.5-flash', detail: 'quota', at: 3000 },
      { kind: 'fallback', model: 'models/gemini-3-flash-preview', detail: 'cadangan', at: 2000 },
      { kind: 'unavailable', model: 'models/gemini-3.5-flash', detail: 'semua gagal', at: 4000 },
    ],
  });
  assert.deepEqual(list.map((n) => n.kind), ['ai-unavailable', 'ai-exhausted', 'ai-fallback']);
  const exhausted = list.find((n) => n.kind === 'ai-exhausted')!;
  assert.equal(exhausted.title, 'Kuota model gemini-3.5-flash habis');
  assert.match(exhausted.message, /\(2 kali\)/);
  assert.equal(exhausted.at, 3000);
});

test('nothing to report gives an empty list', () => {
  assert.deepEqual(buildAdminNotifications({ pendingUsers: [], aiConfigured: true, aiEvents: [] }), []);
});

test('the AI event log keeps recent events, newest first', () => {
  const t = Date.now();
  recordAiEvent({ kind: 'failed', model: 'm1', detail: 'x', at: t - 10 });
  recordAiEvent({ kind: 'fallback', model: 'm2', detail: 'y', at: t });
  const recent = recentAiEvents(t - 100);
  assert.deepEqual(recent.slice(0, 2).map((e) => e.model), ['m2', 'm1']);
  assert.equal(recentAiEvents(t + 1).length, 0);
});
