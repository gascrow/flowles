import { readFlowlessConfig } from './flowlessConfig';
import type { LlmCall, LlmMessage } from '../ai/repair';
import { PROCESS_JSON_SCHEMA } from '../ai/schema';
import { recordAiEvent } from './aiEvents';
import type { LlmEvent } from '../ai/pipelineLog';
import { isLocalModelId, modelsToTry, resolveModelTimeoutMs } from '../ai/models';
import { recordUsage, usageFrom } from './aiUsage';
import { createSopRedactor } from './sopRedaction';

/** Feature names for the usage chart, from the JSON schema a call asks for. */
const FEATURE_OF: Record<string, string> = { process: 'Buat diagram', assistant: 'Asisten chat', suggestion: 'Saran tulisan', sop_document: 'Dokumen SOP' };

/** Local models on a laptop are slow; override with FLOWLESS_LLM_TIMEOUT_MS. */
const LLM_TIMEOUT_MS = Number(process.env.FLOWLESS_LLM_TIMEOUT_MS) || 300000;
/**
 * A model that has not answered after this long is skipped for the next one in the list (a hanging
 * cloud model would otherwise keep the user waiting minutes). The last model always gets the full time,
 * so a single slow local model is not cut off. Override with FLOWLESS_LLM_FALLBACK_AFTER_MS.
 */
const FALLBACK_AFTER_MS = Number(process.env.FLOWLESS_LLM_FALLBACK_AFTER_MS) || 60000;
/** Set FLOWLESS_LLM_JSON_SCHEMA=false for a provider that rejects `response_format: json_schema`. */
const USE_JSON_SCHEMA = (process.env.FLOWLESS_LLM_JSON_SCHEMA || 'true').toLowerCase() !== 'false';
/** Disable thinking tokens by default on local Ollama models for structured JSON calls (override with FLOWLESS_OLLAMA_THINK=true). */
const OLLAMA_THINK = (process.env.FLOWLESS_OLLAMA_THINK || 'false').toLowerCase() === 'true';
/** Ensure long SOP PDFs + prompt fit inside local Ollama context (override with FLOWLESS_OLLAMA_NUM_CTX). */
const OLLAMA_NUM_CTX = Number(process.env.FLOWLESS_OLLAMA_NUM_CTX) || 16384;

/** Build the chat-completion payload; local Ollama models also receive `think` and `num_ctx` options. */
export function buildCompletionPayload(
  model: string,
  messages: LlmMessage[],
  schemaName: string,
  schema: Record<string, unknown>,
  options: { useJsonSchema?: boolean; think?: boolean; numCtx?: number } = {}
): Record<string, unknown> {
  const useSchema = options.useJsonSchema ?? USE_JSON_SCHEMA;
  return {
    model,
    stream: false,
    temperature: 0.2,
    messages,
    ...(useSchema
      ? { response_format: { type: 'json_schema', json_schema: { name: schemaName, schema } } }
      : {}),
    ...(isLocalModelId(model)
      ? { options: { think: options.think ?? OLLAMA_THINK, num_ctx: options.numCtx ?? OLLAMA_NUM_CTX } }
      : {}),
  };
}


type Usage = { promptTokens: number; completionTokens: number };
type Attempt = ({ kind: 'ok'; content: string } | { kind: 'busy' | 'exhausted' | 'failed'; detail: string }) & { usage?: Usage };

/** Error bodies come as `{error}` or `[{error}]` (Gemini through the backend), sometimes with HTTP 200. */
function errorOf(data: unknown): { code?: number; message?: string } | null {
  const first = Array.isArray(data) ? data[0] : data;
  const err = first && typeof first === 'object' ? (first as any).error : null;
  return err && typeof err === 'object' ? err : null;
}

/**
 * Chat-completion client for the Flowles backend. Uses the unified `/api/chat/completions`, which
 * serves every connection (cloud OpenAI-compatible and on-premise Ollama), and falls back to
 * `/openai/chat/completions` for older backends. Short busy spikes (429/503) are retried; a daily
 * quota or a failing model moves on to the next model in FLOWLESS_FALLBACK_MODELS.
 * Returns null when no model is set up. `usedModel()` tells which model answered last.
 */
export async function createFlowlessLlm(
  options: {
    schema?: Record<string, unknown>;
    schemaName?: string;
    /** Cancels the model calls (the user pressed Stop; the browser closed the request). */
    signal?: AbortSignal;
    /** Every attempt is reported here, for the process log. */
    onEvent?: (e: LlmEvent) => void;
    /** Model the user picked in the chat; used first only when it is one of the admin's models. */
    preferredModel?: unknown;
    /** Feature name in Admin > Pemakaian AI; defaults from the schema name. */
    feature?: string;
  } = {}
): Promise<{ call: LlmCall; modelId: string; usedModel: () => string } | null> {
  const schema = options.schema || (PROCESS_JSON_SCHEMA as unknown as Record<string, unknown>);
  const schemaName = options.schemaName || 'process';
  const feature = options.feature || FEATURE_OF[schemaName] || schemaName;
  // Backup models come from Admin > Koneksi AI, or FLOWLESS_FALLBACK_MODELS (comma-separated).
  const { baseUrl, apiToken, modelId, fallbackModels: FALLBACK_MODELS, allowLocalModels } = await readFlowlessConfig();
  if (!baseUrl || !apiToken || !modelId) return null;
  const redact = createSopRedactor();
  const base = baseUrl.replace(/\/$/, '');
  const configuredModels = [modelId, ...FALLBACK_MODELS];
  const preferred = options.preferredModel;
  let verifiedLocal = false;
  if (allowLocalModels && typeof preferred === 'string' && !configuredModels.includes(preferred) && isLocalModelId(preferred)) {
    const signal = AbortSignal.timeout(8_000);
    const catalog = await fetch(`${base}/api/models`, {
      headers: { Authorization: `Bearer ${apiToken}` },
      redirect: 'error',
      cache: 'no-store',
      signal: options.signal ? AbortSignal.any([signal, options.signal]) : signal,
    }).then((response) => response.ok ? response.json() : null).catch(() => null);
    verifiedLocal = Array.isArray(catalog?.data) && catalog.data.some(
      (model: { id?: unknown; owned_by?: unknown; ollama?: unknown } | null) =>
        model?.id === preferred && (model.owned_by === 'ollama' || Boolean(model.ollama)),
    );
  }
  const models = modelsToTry(configuredModels, preferred, verifiedLocal);
  // The first model to try: the user's pick when allowed, else the admin's main model.
  const firstModel = models[0];
  let lastUsed = firstModel;
  // A model whose daily quota ran out is skipped for the rest of this process.
  const exhausted = (globalThis as any).__flowlesExhaustedModels as Map<string, number> | undefined;
  const exhaustedUntil: Map<string, number> = exhausted || new Map();
  (globalThis as any).__flowlesExhaustedModels = exhaustedUntil;

  const timeoutFor = (model: string) =>
    resolveModelTimeoutMs(model, models, exhaustedUntil, LLM_TIMEOUT_MS, FALLBACK_AFTER_MS);
  const post = (path: string, model: string, messages: LlmMessage[]) =>
    fetch(`${base}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildCompletionPayload(model, messages, schemaName, schema)),
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(timeoutFor(model))]) : AbortSignal.timeout(timeoutFor(model)),
    });

  const attempt = async (model: string, messages: LlmMessage[]): Promise<Attempt> => {
    try {
      let res = await post('/api/chat/completions', model, messages);
      // Local Ollama models are only on /api/chat/completions; skip the /openai fallback for them.
      // For cloud models on older backends, /openai/chat/completions is the correct path, but the
      // Ollama-specific options block must not be forwarded (buildCompletionPayload already omits it
      // for non-local models, so the payload sent to /openai is already clean).
      if (!isLocalModelId(model) && (res.status === 404 || res.status === 405)) {
        res = await post('/openai/chat/completions', model, messages);
      }
      const text = await res.text();
      let data: unknown = null;
      try {
        data = JSON.parse(text);
      } catch {
        // Gemini error bodies can contain raw newlines; fall through to the status and text checks.
      }
      const err = errorOf(data);
      const status = err?.code || res.status;
      const message = err?.message || (res.ok ? '' : text.slice(0, 200));
      if (/per day|quota|RESOURCE_EXHAUSTED|no longer available/i.test(message || text)) {
        return { kind: 'exhausted', detail: 'Kuota habis atau model tidak tersedia.' };
      }
      if (status === 429 || status === 503) return { kind: 'busy', detail: `Penyedia sedang sibuk (HTTP ${res.status}).` };
      if (!res.ok || err) return { kind: 'failed', detail: `Penyedia menolak permintaan (HTTP ${res.status}).` };
      const content = (data as any)?.choices?.[0]?.message?.content;
      return typeof content === 'string' ? { kind: 'ok', content, usage: usageFrom(data) } : { kind: 'failed', detail: 'jawaban kosong' };
    } catch (err) {
      if ((err as Error)?.name === 'TimeoutError') return { kind: 'failed', detail: `tidak menjawab dalam ${Math.round(timeoutFor(model) / 1000)} s` };
      return { kind: 'failed', detail: 'Koneksi ke penyedia AI gagal.' };
    }
  };

  const call: LlmCall = async (messages) => {
    const redactedMessages = messages.map((message) => ({ ...message, content: redact.text(message.content) }));
    let lastProblem = '';
    const emit = options.onEvent || (() => undefined);
    for (const model of models) {
      if ((exhaustedUntil.get(model) || 0) > Date.now()) continue;
      for (let i = 0; i < 3; i++) {
        if (options.signal?.aborted) {
          emit({ kind: 'aborted', model });
          return null;
        }
        const started = Date.now();
        const r = await attempt(model, redactedMessages);
        recordUsage({
          model,
          feature,
          outcome: r.kind,
          ms: Date.now() - started,
          promptTokens: r.usage?.promptTokens || 0,
          completionTokens: r.usage?.completionTokens || 0,
        });
        if (options.signal?.aborted) {
          emit({ kind: 'aborted', model });
          return null;
        }
        if (r.kind === 'ok') {
          lastUsed = model;
          if (model !== firstModel) {
            recordAiEvent({ kind: 'fallback', model, detail: `Model ${firstModel} tidak tersedia; dijawab oleh model cadangan.` });
            emit({ kind: 'fallback', model });
          }
          emit({ kind: 'answer', model, ms: Date.now() - started });
          return r.content;
        }
        emit({ kind: r.kind, model, detail: r.detail.slice(0, 120) });
        console.warn(`LLM ${model}: ${r.kind} (${r.detail})`);
        lastProblem = r.detail;
        if (r.kind === 'exhausted') {
          exhaustedUntil.set(model, Date.now() + 60 * 60 * 1000); // retry this model in an hour
          recordAiEvent({ kind: 'exhausted', model, detail: r.detail });
          break;
        }
        if (r.kind === 'failed') {
          recordAiEvent({ kind: 'failed', model, detail: r.detail });
          break;
        }
        await new Promise((res) => setTimeout(res, (i + 1) * 3000)); // busy: short backoff, same model
      }
    }
    recordAiEvent({ kind: 'unavailable', model: firstModel, detail: lastProblem || 'Semua model sedang tidak tersedia.' });
    return null;
  };

  return { call, modelId: firstModel, usedModel: () => lastUsed };
}
