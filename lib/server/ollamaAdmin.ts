import { backendFetch } from '@/lib/server/backendProxy';
export { SUGGESTED_MODELS, validModelName } from '@/lib/ai/ollamaModels';

/** Address of the on-premise server set in Admin > Koneksi AI (read with the admin's session). */
export async function ollamaUrl(adminToken: string): Promise<{ url: string; enabled: boolean } | null> {
  const r = await backendFetch('/ollama/config', { token: adminToken, timeoutMs: 8000 });
  const url: string | undefined = r.data?.OLLAMA_BASE_URLS?.[0];
  if (!r.ok || !url) return null;
  return { url: url.replace(/\/$/, ''), enabled: Boolean(r.data?.ENABLE_OLLAMA_API) };
}

export async function ollamaJson(url: string, path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<any> {
  const res = await fetch(`${url}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
    cache: 'no-store',
    signal: AbortSignal.timeout(init.timeoutMs ?? 8000),
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text.slice(0, 200) };
  }
  if (!res.ok) throw new Error(data?.error || `Ollama ${res.status}`);
  return data;
}

/** After installing or removing a model the backend's model list must be refreshed for users. */
export async function refreshBackendModels(adminToken: string): Promise<void> {
  await backendFetch('/api/models?refresh=true', { token: adminToken, timeoutMs: 30000 });
}

