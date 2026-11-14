import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/session';
import { upstreamError } from '@/lib/auth/upstreamError';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';

export async function GET(req: NextRequest) {
  const session = await requireAdminSession(req);
  if (session instanceof NextResponse) return session;

  const base = getFlowlessBaseUrl().replace(/\/$/, '');

  try {
    const upstream = await fetch(`${base}/api/v1/admin/pipeline-config`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${session.token}`,
      },
      signal: AbortSignal.timeout(10000),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: upstreamError(data, 'Gagal memuat konfigurasi pipeline.') },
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

export async function PUT(req: NextRequest) {
  const session = await requireAdminSession(req);
  if (session instanceof NextResponse) return session;

  const base = getFlowlessBaseUrl().replace(/\/$/, '');
  const body = await req.json().catch(() => ({}));

  try {
    const upstream = await fetch(`${base}/api/v1/admin/pipeline-config`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: upstreamError(data, 'Gagal menyimpan konfigurasi pipeline.') },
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
