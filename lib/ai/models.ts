/** Models a user may pick in the chat: the admin's main + backup models (Admin > Koneksi AI). */
export interface ModelOption {
  id: string;
  label: string;
  source: 'cloud' | 'onprem';
  available: boolean;
}

/** "models/gemini-3.5-flash-lite" → "Gemini 3.5 Flash Lite"; local ids like "qwen2.5:7b" stay as they are. */
export function modelLabel(id: string): string {
  const name = id.replace(/^models\//, '');
  if (/^(gemini|gpt|claude)/i.test(name)) {
    return name
      .split('-')
      .map((part) => (/^\d/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
      .join(' ')
      .replace(/^Gpt/, 'GPT');
  }
  return name;
}

/**
 * Ollama ids carry a tag ("qwen2.5:3b") with no path separator; cloud ids use "models/..." or plain
 * "gpt-4o". The !id.includes('/') guard prevents namespaced ids like "hf.co/model:latest" from being
 * misclassified as local Ollama models.
 */
export function isLocalModelId(id: string): boolean {
  return /:/.test(id) && !id.startsWith('models/') && !/^https?:/.test(id) && !id.includes('/');
}

/**
 * Models to try, in order. The user's pick goes first when the admin allows it: one of the admin's
 * models, or (when the admin allows local models) any model on the on-premise server.
 * When a local model is chosen, cloud fallbacks are filtered out to avoid inadvertent data leakage.
 */
export function modelsToTry(allowed: string[], preferred: unknown, allowLocalModels: boolean): string[] {
  if (typeof preferred === 'string' && allowLocalModels && isLocalModelId(preferred)) {
    // Keep only local models; prepend the user's pick if the admin list lacks it.
    const localAllowed = allowed.filter(isLocalModelId);
    const list = localAllowed.includes(preferred) ? orderModels(localAllowed, preferred) : [preferred, ...localAllowed];
    return list.length ? list : [preferred];
  }
  return orderModels(allowed, preferred);
}

/** Put the user's chosen model first when the admin allows it; otherwise keep the admin's order. */
export function orderModels(allowed: string[], preferred: unknown): string[] {
  const list = Array.from(new Set(allowed.filter(Boolean)));
  if (typeof preferred !== 'string' || !list.includes(preferred)) return list;
  return [preferred, ...list.filter((m) => m !== preferred)];
}

/**
 * Pick the per-attempt timeout for a model: local on-premise models and the last non-exhausted
 * model get the full `llmTimeoutMs`, while earlier cloud models fail fast at `fallbackAfterMs`.
 */
export function resolveModelTimeoutMs(
  model: string,
  models: string[],
  exhaustedUntil: ReadonlyMap<string, number>,
  llmTimeoutMs: number,
  fallbackAfterMs: number,
  now = Date.now()
): number {
  if (isLocalModelId(model)) return llmTimeoutMs;
  const active = models.filter((m) => (exhaustedUntil.get(m) || 0) <= now);
  const last = active[active.length - 1] ?? models[models.length - 1];
  return model === last ? llmTimeoutMs : Math.min(llmTimeoutMs, fallbackAfterMs);
}
