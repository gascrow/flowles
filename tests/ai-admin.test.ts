import test from 'node:test';
import assert from 'node:assert/strict';
import { isLocalModelId, modelsToTry, resolveModelTimeoutMs } from '../lib/ai/models';
import { buildCompletionPayload } from '../lib/server/llm';
import { summarizeUsage, usageFrom, type UsageRecord } from '../lib/server/aiUsage';
import { validModelName } from '../lib/ai/ollamaModels';
import { tokenExpiry } from '../lib/server/flowlessConfig';

test('local model ids are told apart from cloud ids', () => {
  assert.equal(isLocalModelId('qwen2.5:3b'), true);
  assert.equal(isLocalModelId('models/gemini-3.5-flash'), false);
  assert.equal(isLocalModelId('gpt-4o'), false);
});

test('a user may pick any local model when the admin allows it, cloud only from the admin list', () => {
  const admin = ['models/gemini-3.5-flash', 'models/gemini-3.5-flash-lite'];
  // A local pick stays local: the SOP is not sent to a cloud model as a fallback.
  assert.deepEqual(modelsToTry(admin, 'qwen2.5:3b', true), ['qwen2.5:3b']);
  assert.deepEqual(modelsToTry([...admin, 'llama3:8b'], 'qwen2.5:3b', true), ['qwen2.5:3b', 'llama3:8b']);
  assert.deepEqual(modelsToTry(admin, 'qwen2.5:3b', false), admin);
  assert.deepEqual(modelsToTry(admin, 'gpt-4o', true), admin);
  assert.deepEqual(modelsToTry(admin, 'models/gemini-3.5-flash-lite', true), ['models/gemini-3.5-flash-lite', 'models/gemini-3.5-flash']);
});

test('usage summary splits cloud and local per day, model and feature', () => {
  const now = new Date('2026-11-26T12:00:00').getTime();
  const rec = (o: Partial<UsageRecord>): UsageRecord => ({
    ts: now, model: 'models/gemini-3.5-flash', source: 'cloud', feature: 'Buat diagram', outcome: 'ok', ms: 2000, promptTokens: 100, completionTokens: 50, ...o,
  });
  const s = summarizeUsage(
    [
      rec({}),
      rec({ model: 'qwen2.5:3b', source: 'onprem', ms: 6000, promptTokens: 300, completionTokens: 100 }),
      rec({ outcome: 'exhausted', promptTokens: 0, completionTokens: 0, ts: now - 86400000 }),
    ],
    7,
    now
  );
  assert.equal(s.days.length, 7);
  const today = s.days[6];
  assert.equal(today.cloudTokens, 150);
  assert.equal(today.localTokens, 400);
  assert.equal(s.days[5].failed, 1);
  assert.equal(s.totals.tokens, 550);
  assert.equal(s.totals.avgMs, 4000);
  assert.equal(s.models[0].model, 'qwen2.5:3b');
  assert.equal(s.features[0].calls, 3);
});

test('token counts come from OpenAI-style and Ollama-style usage', () => {
  assert.deepEqual(usageFrom({ usage: { prompt_tokens: 3, completion_tokens: 4 } }), { promptTokens: 3, completionTokens: 4 });
  assert.deepEqual(usageFrom({ usage: { input_tokens: 5, output_tokens: 6 } }), { promptTokens: 5, completionTokens: 6 });
  assert.deepEqual(usageFrom(null), { promptTokens: 0, completionTokens: 0 });
});

test('model names for download are validated', () => {
  assert.equal(validModelName('qwen2.5:7b'), 'qwen2.5:7b');
  assert.equal(validModelName('hf.co/org/model:Q4_K_M'), 'hf.co/org/model:Q4_K_M');
  assert.equal(validModelName('../etc/passwd'), null);
  assert.equal(validModelName('a b'), null);
  assert.equal(validModelName(''), null);
});

test('service token expiry is read from the JWT payload', () => {
  const payload = Buffer.from(JSON.stringify({ id: 'x', exp: 1827195965 })).toString('base64url');
  assert.equal(tokenExpiry(`h.${payload}.s`), 1827195965);
  assert.equal(tokenExpiry('not-a-jwt'), 0);
});

test('local models and the last active model get full timeout instead of early 60s fallback cutoff', () => {
  const now = 1_000_000;
  const models = ['qwen3.5:27b', 'models/gemini-3.1-pro-preview'];
  const exhausted = new Map<string, number>([['models/gemini-3.1-pro-preview', now + 60_000]]);
  // Local model placed first by user choice still gets full 300s timeout
  assert.equal(resolveModelTimeoutMs('qwen3.5:27b', models, new Map(), 300_000, 60_000, now), 300_000);
  // Earlier cloud model fails fast when a non-exhausted backup exists
  const cloudFirst = ['models/gemini-3.1-pro-preview', 'models/gemini-2.5-flash'];
  assert.equal(resolveModelTimeoutMs('models/gemini-3.1-pro-preview', cloudFirst, new Map(), 300_000, 60_000, now), 60_000);
  // Cloud model whose backup is exhausted gets full timeout
  const cloudWithExhaustedBackup = ['models/gemini-2.5-flash', 'models/gemini-3.1-pro-preview'];
  assert.equal(resolveModelTimeoutMs('models/gemini-2.5-flash', cloudWithExhaustedBackup, exhausted, 300_000, 60_000, now), 300_000);
});

test('local Ollama models receive think=false and num_ctx options while cloud models do not', () => {
  const localBody = buildCompletionPayload('qwen3.5:9b', [{ role: 'user', content: 'hi' }], 'process', { type: 'object' });
  assert.deepEqual((localBody as any).options, { think: false, num_ctx: 16384 });
  const cloudBody = buildCompletionPayload('models/gemini-3.1-pro-preview', [{ role: 'user', content: 'hi' }], 'process', { type: 'object' });
  assert.equal((cloudBody as any).options, undefined);
});
