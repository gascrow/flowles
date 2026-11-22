import { readFlowlessConfig } from './flowlessConfig';
import type { LlmCall, LlmMessage } from '../ai/repair';
import { PROCESS_JSON_SCHEMA } from '../ai/schema';

/** Local models on a laptop are slow; override with FLOWLESS_LLM_TIMEOUT_MS. */
const LLM_TIMEOUT_MS = Number(process.env.FLOWLESS_LLM_TIMEOUT_MS) || 180000;
/** Set FLOWLESS_LLM_JSON_SCHEMA=false for a provider that rejects `response_format: json_schema`. */
const USE_JSON_SCHEMA = (process.env.FLOWLESS_LLM_JSON_SCHEMA || 'true').toLowerCase() !== 'false';

/**
 * Chat-completion client for the Flowles backend. Uses the unified `/api/chat/completions`, which
 * serves every connection (cloud OpenAI-compatible and on-premise Ollama), and falls back to
 * `/openai/chat/completions` for older backends. Returns null when no model is set up.
 */
export async function createFlowlessLlm(): Promise<{ call: LlmCall; modelId: string } | null> {
  const { baseUrl, apiToken, modelId } = await readFlowlessConfig();
  if (!baseUrl || !apiToken || !modelId) return null;
  const base = baseUrl.replace(/\/$/, '');

  const post = (path: string, messages: LlmMessage[]) =>
    fetch(`${base}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelId,
        stream: false,
        temperature: 0.2,
        messages,
        ...(USE_JSON_SCHEMA
          ? { response_format: { type: 'json_schema', json_schema: { name: 'process', schema: PROCESS_JSON_SCHEMA } } }
          : {}),
      }),
      signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    });

  const call: LlmCall = async (messages) => {
    try {
      let res = await post('/api/chat/completions', messages);
      if (res.status === 404 || res.status === 405) res = await post('/openai/chat/completions', messages);
      // Cloud models answer 429/503 when busy; these spikes are short, so retry twice with backoff.
      for (let attempt = 1; attempt <= 2 && (res.status === 429 || res.status === 503); attempt++) {
        await new Promise((r) => setTimeout(r, attempt * 3000));
        res = await post('/api/chat/completions', messages);
      }
      if (!res.ok) {
        console.warn(`LLM backend returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
        return null;
      }
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      return typeof content === 'string' ? content : null;
    } catch (err) {
      console.warn('LLM backend call failed:', err);
      return null;
    }
  };

  return { call, modelId };
}
