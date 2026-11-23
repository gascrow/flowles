import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch } from '@/lib/server/backendProxy';
import { readFlowlessConfig } from '@/lib/server/flowlessConfig';
import { ModelOption, modelLabel } from '@/lib/ai/models';

/**
 * Models the signed-in user may choose in the chat: only the admin's main and backup models, each
 * marked cloud or on-premise (Ollama) and whether the backend currently serves it.
 */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  const cfg = await readFlowlessConfig();
  const allowed = Array.from(new Set([cfg.modelId, ...cfg.fallbackModels].filter(Boolean)));
  if (!allowed.length || !cfg.apiToken) return NextResponse.json({ models: [] as ModelOption[] });

  // The server's own token lists every connection; users never see models outside the allowed list.
  const r = await backendFetch('/api/models', { token: cfg.apiToken, timeoutMs: 15000 });
  const served: any[] = Array.isArray(r.data?.data) ? r.data.data : [];
  const byId = new Map(served.map((m) => [m.id, m]));
  const models: ModelOption[] = allowed.map((id) => {
    const m = byId.get(id);
    const local = m ? m.owned_by === 'ollama' || Boolean(m.ollama) : /:/.test(id) && !id.startsWith('models/');
    return { id, label: modelLabel(id), source: local ? 'onprem' : 'cloud', available: r.ok ? Boolean(m) : true };
  });
  return NextResponse.json({ models });
}
