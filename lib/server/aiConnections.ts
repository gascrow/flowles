/** Helpers for Admin > Koneksi AI: provider presets and URL validation. */

export const CLOUD_PROVIDERS: Record<string, { label: string; baseUrl: string }> = {
  gemini: { label: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
};

/** http(s) only; plain http only for local hosts (on-premise servers on the same network). */
export function validServiceUrl(raw: unknown, allowPlainHttp: boolean): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:') return u.toString().replace(/\/$/, '');
    if (u.protocol === 'http:' && allowPlainHttp) return u.toString().replace(/\/$/, '');
    return null;
  } catch {
    return null;
  }
}

export function maskKey(key: string | undefined): string | null {
  if (!key) return null;
  return key.length > 8 ? `••••${key.slice(-4)}` : '••••';
}

export function providerOf(baseUrl: string | undefined): string {
  if (!baseUrl) return 'custom';
  for (const [id, p] of Object.entries(CLOUD_PROVIDERS)) if (baseUrl.replace(/\/$/, '') === p.baseUrl) return id;
  return 'custom';
}

/**
 * Mint a long-lived service token for the Flowles web server, with the signed-in admin's session.
 * Older backends without the endpoint fall back to the admin's session token (expires with it).
 */
export async function mintServiceToken(
  backendFetch: (path: string, opts: any) => Promise<{ ok: boolean; status: number; data: any }>,
  adminToken: string
): Promise<{ token: string; expiresAt: number; longLived: boolean } | { error: string; status: number }> {
  const r = await backendFetch('/api/v1/auths/service-token', { method: 'POST', token: adminToken, timeoutMs: 10000 });
  let token = '';
  let expiresAt = 0;
  let longLived = true;
  if (r.ok && typeof r.data?.token === 'string') {
    token = r.data.token;
    expiresAt = Number(r.data.expires_at) || 0;
  } else if (r.status === 404 || r.status === 405) {
    token = adminToken;
    longLived = false;
  } else {
    return { error: r.status === 503 ? 'Backend tidak terjangkau.' : 'Backend menolak membuat token layanan.', status: r.status || 502 };
  }
  // The token must reach the admin-only connection settings, which Flowles reads on the admin's behalf.
  const check = await backendFetch('/openai/config', { token, timeoutMs: 10000 });
  if (!check.ok) return { error: 'Token layanan ditolak backend.', status: 502 };
  return { token, expiresAt, longLived };
}
