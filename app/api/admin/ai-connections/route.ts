import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch } from '@/lib/server/backendProxy';
import { getFlowlessConfigStatus, readFlowlessConfig, writeServiceToken } from '@/lib/server/flowlessConfig';
import { maskKey, mintServiceToken, providerOf } from '@/lib/server/aiConnections';

const RENEW_BEFORE_S = 30 * 24 * 3600;

/** Current AI connections (cloud + on-premise), available models and the model choice. Keys are masked. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  // A service token connected here is renewed quietly when it nears expiry, while an admin is signed in.
  let service = await getFlowlessConfigStatus();
  if (service.source === 'file' && service.expiresAt && service.expiresAt - Date.now() / 1000 < RENEW_BEFORE_S) {
    const minted = await mintServiceToken(backendFetch, auth.token);
    if (!('error' in minted) && minted.longLived) {
      await writeServiceToken(minted.token, minted.expiresAt);
      service = await getFlowlessConfigStatus();
    }
  }

  const [openai, ollama, models, cfg] = await Promise.all([
    backendFetch('/openai/config', { token: auth.token, timeoutMs: 10000 }),
    backendFetch('/ollama/config', { token: auth.token, timeoutMs: 10000 }),
    backendFetch('/api/models?refresh=true', { token: auth.token, timeoutMs: 30000 }),
    readFlowlessConfig(),
  ]);
  if (openai.status === 503) return NextResponse.json({ error: 'Backend tidak terjangkau.' }, { status: 503 });

  const cloudUrl: string | undefined = openai.data?.OPENAI_API_BASE_URLS?.[0];
  const cloudKey: string | undefined = openai.data?.OPENAI_API_KEYS?.[0];
  const list: any[] = Array.isArray(models.data?.data) ? models.data.data : [];

  return NextResponse.json({
    cloud: {
      enabled: Boolean(openai.data?.ENABLE_OPENAI_API),
      provider: providerOf(cloudUrl),
      baseUrl: cloudUrl || '',
      keySet: Boolean(cloudKey),
      keyMasked: maskKey(cloudKey),
    },
    onprem: {
      enabled: Boolean(ollama.data?.ENABLE_OLLAMA_API),
      url: ollama.data?.OLLAMA_BASE_URLS?.[0] || '',
    },
    models: list
      .filter((m) => typeof m?.id === 'string')
      .map((m) => ({ id: m.id, source: m.owned_by === 'ollama' || m.ollama ? 'onprem' : 'cloud' })),
    choice: {
      modelId: cfg.modelId || '',
      fallbackModels: cfg.fallbackModels,
      fromAdmin: cfg.modelSource === 'admin',
      allowLocalModels: cfg.allowLocalModels,
    },
    service: { source: service.source, expiresAt: service.expiresAt },
  });
}
