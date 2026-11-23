import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch, backendError } from '@/lib/server/backendProxy';
import { validServiceUrl } from '@/lib/server/aiConnections';

/** Save the on-premise (Ollama) connection: server address and on/off. */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const enabled = body.enabled !== false;
  const url = validServiceUrl(body.url || 'http://localhost:11434', true);
  if (!url) return NextResponse.json({ error: 'Alamat server Ollama harus URL http(s) yang valid.' }, { status: 400 });

  const r = await backendFetch('/ollama/config/update', {
    method: 'POST',
    token: auth.token,
    body: { ENABLE_OLLAMA_API: enabled, OLLAMA_BASE_URLS: [url], OLLAMA_API_CONFIGS: {} },
    timeoutMs: 15000,
  });
  if (!r.ok) return backendError(r, 'Gagal menyimpan konfigurasi on-premise.');
  return NextResponse.json({ success: true });
}
