import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modelLabel, orderModels } from '../lib/ai/models';
import { parseSettings, DEFAULT_SETTINGS } from '../lib/workspace/settings';
import { toStoredChat, fromStoredChat, MAX_STORED_CHECKPOINTS } from '../lib/chat/history';
import type { ChatMessage, SOPProcessExtraction } from '../lib/types/process';

test('models: readable labels without icons; local ids unchanged', () => {
  assert.equal(modelLabel('models/gemini-3.5-flash'), 'Gemini 3.5 Flash');
  assert.equal(modelLabel('models/gemini-3.5-flash-lite'), 'Gemini 3.5 Flash Lite');
  assert.equal(modelLabel('gpt-4.1-mini'), 'GPT 4.1 Mini');
  assert.equal(modelLabel('qwen2.5:7b'), 'qwen2.5:7b');
});

test('models: a user pick goes first only when the admin allows it', () => {
  const allowed = ['models/gemini-3.5-flash', 'models/gemini-3.5-flash-lite', 'qwen2.5:7b'];
  assert.deepEqual(orderModels(allowed, 'qwen2.5:7b'), ['qwen2.5:7b', 'models/gemini-3.5-flash', 'models/gemini-3.5-flash-lite']);
  assert.deepEqual(orderModels(allowed, 'gpt-5-pro'), allowed, 'models outside the admin list are ignored');
  assert.deepEqual(orderModels(allowed, undefined), allowed);
  assert.deepEqual(orderModels(['a', 'a', '', 'b'], 42), ['a', 'b']);
});

test('workspace settings: stored values are validated, unknown values fall back to defaults', () => {
  assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings({ showLog: false, autoOpenLog: 'yes', defaultView: 'canvas', defaultSwimlane: true }), {
    showLog: false,
    autoOpenLog: DEFAULT_SETTINGS.autoOpenLog,
    defaultView: 'canvas',
    defaultSwimlane: true,
    animateDrawing: DEFAULT_SETTINGS.animateDrawing,
    writingAi: DEFAULT_SETTINGS.writingAi,
  });
  assert.equal(parseSettings({ defaultView: 'fullscreen' }).defaultView, DEFAULT_SETTINGS.defaultView);
});

const proc = (n: number) =>
  ({
    processName: 'P',
    elements: Array.from({ length: n }, (_, i) => ({ id: `E${i}`, type: 'userTask', name: `Langkah ${i}` })),
    flows: [],
  }) as unknown as SOPProcessExtraction;

test('undo checkpoints: kept on user messages, only the newest are stored, restored safely', () => {
  const messages: ChatMessage[] = [];
  for (let i = 0; i < MAX_STORED_CHECKPOINTS + 3; i++) {
    messages.push({ id: `u${i}`, sender: 'user', content: `pesan ${i}`, timestamp: '', checkpoint: { process: i === 0 ? null : proc(i), sop: `sop ${i}`, title: `T${i}` } });
    messages.push({ id: `a${i}`, sender: 'assistant', content: 'ok', timestamp: '' });
  }
  const stored = toStoredChat(messages);
  const kept = stored.filter((m) => m.checkpoint).map((m) => m.id);
  assert.equal(kept.length, MAX_STORED_CHECKPOINTS);
  assert.equal(kept[0], 'u3', 'oldest checkpoints are dropped first');
  assert.ok(stored.every((m) => m.sender === 'user' || !m.checkpoint));

  const restored = fromStoredChat(JSON.parse(JSON.stringify(stored)));
  const last = restored.find((m) => m.id === `u${MAX_STORED_CHECKPOINTS + 2}`)!;
  assert.equal(last.checkpoint?.process?.elements.length, MAX_STORED_CHECKPOINTS + 2);
  assert.equal(last.checkpoint?.title, `T${MAX_STORED_CHECKPOINTS + 2}`);

  // A checkpoint with an empty diagram (before the first diagram) survives; malformed ones are dropped.
  const empty = fromStoredChat([{ id: 'x', sender: 'user', content: 'a', checkpoint: { process: null, sop: '', title: 'Untitled File' } }]);
  assert.equal(empty[0].checkpoint?.process, null);
  const bad = fromStoredChat([
    { id: 'y', sender: 'user', content: 'a', checkpoint: { process: { elements: 'x' }, sop: '', title: 't' } },
    { id: 'z', sender: 'assistant', content: 'a', checkpoint: { process: null, sop: '', title: 't' } },
  ]);
  assert.equal(bad[0].checkpoint, undefined);
  assert.equal(bad[1].checkpoint, undefined, 'only user messages can be undo points');
});
