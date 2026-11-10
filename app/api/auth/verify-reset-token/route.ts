import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === 'string' ? body.token.trim() : '';

    if (!token) {
      return NextResponse.json({ error: 'Token reset password tidak ditemukan.' }, { status: 400 });
    }

    const base = getFlowlessBaseUrl().replace(/\/$/, '');
    let upstream: Response;
    try {
      upstream = await fetch(`${base}/api/v1/auths/password/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      return NextResponse.json(
        { error: 'Backend tidak dapat dihubungi. Pastikan server Flowles aktif di port 8080.' },
        { status: 503 }
      );
    }

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data.detail || 'Token reset password tidak valid atau sudah kedaluwarsa.' },
        { status: upstream.status }
      );
    }

    return NextResponse.json({ success: true, email: data.email });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

