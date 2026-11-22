import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

export async function GET(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const params = new URLSearchParams({ page: req.nextUrl.searchParams.get('page') || '1' });
  const query = req.nextUrl.searchParams.get('query');
  if (query) params.set('query', query);

  const r = await backendFetch(`/api/v1/users/?${params}`, { token: auth.token, timeoutMs: 10000 });
  if (!r.ok) return backendError(r, 'Gagal memuat data pengguna.');
  return NextResponse.json(r.data);
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = typeof body.role === 'string' ? body.role : 'user';

  if (!name || !email || !password) {
    return NextResponse.json({ error: 'Nama, email, dan password wajib diisi.' }, { status: 400 });
  }

  const r = await backendFetch('/api/v1/auths/add', {
    method: 'POST',
    token: auth.token,
    body: { name, email, password, role },
    timeoutMs: 10000,
  });
  if (!r.ok) return backendError(r, 'Gagal menambahkan pengguna.');
  return NextResponse.json({ success: true, user: r.data });
}
