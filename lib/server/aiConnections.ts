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
