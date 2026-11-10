import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';
import { getTokenFromRequest, fetchCurrentUser } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const currentUser = await fetchCurrentUser(token);
  if (!currentUser || currentUser.role !== 'admin') {
    return NextResponse.json({ error: 'Akses ditolak. Khusus Administrator.' }, { status: 403 });
  }

  const searchParams = req.nextUrl.searchParams;
  const query = searchParams.get('query') || '';
  const page = searchParams.get('page') || '1';

  const base = getFlowlessBaseUrl().replace(/\/$/, '');
  let upstream: Response;
  try {
    const url = new URL(`${base}/api/v1/users/`);
    if (query) url.searchParams.set('query', query);
    url.searchParams.set('page', page);

    upstream = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return NextResponse.json(
      { error: 'Backend tidak dapat dihubungi.' },
      { status: 503 }
    );
  }

  if (!upstream.ok) {
    return NextResponse.json(
      { error: 'Gagal memuat data pengguna.' },
      { status: upstream.status }
    );
  }

  const data = await upstream.json();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const currentUser = await fetchCurrentUser(token);
  if (!currentUser || currentUser.role !== 'admin') {
    return NextResponse.json({ error: 'Akses ditolak. Khusus Administrator.' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = typeof body.role === 'string' ? body.role : 'user';

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Nama, email, dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const base = getFlowlessBaseUrl().replace(/\/$/, '');
    let upstream: Response;
    try {
      upstream = await fetch(`${base}/api/v1/auths/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, email, password, role }),
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      return NextResponse.json(
        { error: 'Backend tidak dapat dihubungi.' },
        { status: 503 }
      );
    }

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data.detail || 'Gagal menambahkan pengguna.' },
        { status: upstream.status }
      );
    }

    return NextResponse.json({ success: true, user: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

