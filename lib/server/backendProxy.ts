import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';
import { getTokenFromRequest } from '@/lib/auth/session';

export interface BackendResult {
  ok: boolean;
  status: number;
  data: any;
}

const UNREACHABLE = 'Backend tidak dapat dihubungi. Pastikan server Flowles aktif di port 8080.';

/** One place for calling the Flowles backend: base URL, auth header, timeout, unreachable → 503. */
export async function backendFetch(
  path: string,
  opts: { method?: 'GET' | 'POST' | 'DELETE'; token?: string | null; body?: unknown; timeoutMs?: number } = {}
): Promise<BackendResult> {
  const { method = 'GET', token, body, timeoutMs = 15000 } = opts;
  const base = getFlowlessBaseUrl().replace(/\/$/, '');
  try {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 503, data: { detail: UNREACHABLE } };
  }
}

/** Error response carrying the backend's detail message when it has one. */
export function backendError(r: BackendResult, fallback: string): NextResponse {
  const detail = typeof r.data?.detail === 'string' ? r.data.detail : fallback;
  return NextResponse.json({ error: detail }, { status: r.status });
}

/** Forward a request to the Flowles backend with the session token; backend enforces auth/ownership. */
export async function proxyToBackend(
  req: NextRequest,
  path: string,
  method: 'GET' | 'POST' | 'DELETE'
): Promise<NextResponse> {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }
  const r = await backendFetch(path, {
    method,
    token,
    body: method === 'POST' ? await req.text() : undefined,
  });
  return r.ok ? NextResponse.json(r.data) : backendError(r, 'Permintaan ke backend gagal.');
}
