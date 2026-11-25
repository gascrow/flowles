import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch, backendError } from '@/lib/server/backendProxy';
import { CLOUD_PROVIDERS, validServiceUrl } from '@/lib/server/aiConnections';

/**
 * Save the cloud (OpenAI-compatible) connection. An empty apiKey keeps the stored key when the
 * provider URL is unchanged, so the admin does not have to paste it again to toggle or re-save.
 */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const enabled = body.enabled !== false;
  const preset = CLOUD_PROVIDERS[body.provider as string];
  const baseUrl = preset ? preset.baseUrl : validServiceUrl(body.baseUrl, false);
  if (!baseUrl) return NextResponse.json({ error: 'Alamat penyedia harus URL https yang valid.' }, { status: 400 });
  const newKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';

  const current = await backendFetch('/openai/config', { token: auth.token, timeoutMs: 10000 });
  if (!current.ok) return backendError(current, 'Gagal membaca konfigurasi cloud.');
  const sameUrl = (current.data?.OPENAI_API_BASE_URLS?.[0] || '').replace(/\/$/, '') === baseUrl;
  const key = newKey || (sameUrl ? current.data?.OPENAI_API_KEYS?.[0] || '' : '');
  if (enabled && !key) return NextResponse.json({ error: 'API key wajib diisi untuk penyedia ini.' }, { status: 400 });

  const r = await backendFetch('/openai/config/update', {
    method: 'POST',
    token: auth.token,
    body: { ENABLE_OPENAI_API: enabled, OPENAI_API_BASE_URLS: [baseUrl], OPENAI_API_KEYS: [key], OPENAI_API_CONFIGS: {} },
    timeoutMs: 15000,
  });
  if (!r.ok) return backendError(r, 'Gagal menyimpan konfigurasi cloud.');
  return NextResponse.json({ success: true });
}
