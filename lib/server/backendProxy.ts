import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';
import { getTokenFromRequest } from '@/lib/auth/session';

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

  const base = getFlowlessBaseUrl().replace(/\/$/, '');
  try {
    const upstream = await fetch(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      },
      body: method === 'POST' ? await req.text() : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const detail = typeof data?.detail === 'string' ? data.detail : 'Permintaan ke backend gagal.';
      return NextResponse.json({ error: detail }, { status: upstream.status });
    }
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: 'Backend tidak dapat dihubungi. Pastikan server Flowles aktif di port 8080.' },
      { status: 503 }
    );
  }
}
