import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch } from '@/lib/server/backendProxy';
import { readFlowlessConfig } from '@/lib/server/flowlessConfig';
import { ModelOption, isLocalModelId, modelLabel } from '@/lib/ai/models';

/**
 * Models the signed-in user may choose in the chat: the admin's main and backup models, plus every model
 * installed on the on-premise (Ollama) server when the admin allows local models. Each is marked cloud
 * or on-premise and whether the backend serves it right now (a disabled cloud connection serves none).
 */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  const cfg = await readFlowlessConfig();
  const adminModels = Array.from(new Set([cfg.modelId, ...cfg.fallbackModels].filter(Boolean)));
  if (!cfg.apiToken) return NextResponse.json({ models: [] as ModelOption[] });

  // The server's own token lists every connection; users never see cloud models outside the admin's list.
  const r = await backendFetch('/api/models', { token: cfg.apiToken, timeoutMs: 15000 });
  const served: any[] = Array.isArray(r.data?.data) ? r.data.data : [];
  const byId = new Map(served.map((m) => [m.id, m]));
  const isLocal = (id: string) => {
    const m = byId.get(id);
    return m ? m.owned_by === 'ollama' || Boolean(m.ollama) : isLocalModelId(id);
  };
  const localServed = cfg.allowLocalModels ? served.filter((m) => typeof m?.id === 'string' && (m.owned_by === 'ollama' || m.ollama)).map((m) => m.id as string) : [];
  const ids = Array.from(new Set([...adminModels, ...localServed]));
  const models: ModelOption[] = ids.map((id) => ({
    id,
    label: modelLabel(id),
    source: isLocal(id) ? 'onprem' : 'cloud',
    available: r.ok ? byId.has(id) : true,
  }));
  return NextResponse.json({ models });
}
