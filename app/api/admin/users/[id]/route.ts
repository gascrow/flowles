import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';
import { getTokenFromRequest, fetchCurrentUser } from '@/lib/auth/session';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const currentUser = await fetchCurrentUser(token);
  if (!currentUser || currentUser.role !== 'admin') {
    return NextResponse.json({ error: 'Akses ditolak. Khusus Administrator.' }, { status: 403 });
  }

  const userId = params.id;
  try {
    const body = await req.json().catch(() => ({}));
    const base = getFlowlessBaseUrl().replace(/\/$/, '');

    const upstream = await fetch(`${base}/api/v1/users/${userId}/update`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data.detail || 'Gagal memperbarui pengguna.' },
        { status: upstream.status }
      );
    }

    return NextResponse.json({ success: true, user: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const currentUser = await fetchCurrentUser(token);
  if (!currentUser || currentUser.role !== 'admin') {
    return NextResponse.json({ error: 'Akses ditolak. Khusus Administrator.' }, { status: 403 });
  }

  const userId = params.id;
  try {
    const base = getFlowlessBaseUrl().replace(/\/$/, '');

    const upstream = await fetch(`${base}/api/v1/users/${userId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(10000),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data.detail || 'Gagal menghapus pengguna.' },
        { status: upstream.status }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

