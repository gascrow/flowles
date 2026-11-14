import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/session';
import { upstreamError } from '@/lib/auth/upstreamError';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';

export async function POST(req: NextRequest) {
  const session = await requireAdminSession(req);
  if (session instanceof NextResponse) return session;

  const base = getFlowlessBaseUrl().replace(/\/$/, '');
  const body = await req.json().catch(() => ({}));

  try {
    const upstream = await fetch(`${base}/api/v1/admin/models`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: upstreamError(data, 'Gagal memuat model.') },
        { status: upstream.status }
      );
    }
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { error: 'Backend tidak dapat dihubungi.' },
      { status: 503 }
    );
  }
}
