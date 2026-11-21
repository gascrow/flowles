import { NextRequest, NextResponse } from 'next/server';
import { setSessionCookies, AuthUser } from '@/lib/auth/session';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return NextResponse.json({ error: 'Email dan password wajib diisi.' }, { status: 400 });
  }

  const r = await backendFetch('/api/v1/auths/signin', { method: 'POST', body: { email, password }, timeoutMs: 10000 });
  if (!r.ok) return backendError(r, 'Email atau password salah.');

  const data = r.data;
  if (!data.token) {
    return NextResponse.json({ error: 'Gagal mendapatkan token autentikasi.' }, { status: 500 });
  }

  const user: AuthUser = {
    id: data.id,
    name: data.name || email.split('@')[0],
    email: data.email,
    role: data.role || 'user',
    profile_image_url: data.profile_image_url,
  };

  if (user.role === 'pending') {
    return NextResponse.json(
      {
        error: 'Akun Anda sedang menunggu persetujuan Administrator sebelum dapat masuk.',
        pending: true,
      },
      { status: 403 }
    );
  }

  const res = NextResponse.json({
    success: true,
    user,
    redirectTo: user.role === 'admin' ? '/admin' : '/dashboard',
  });
  setSessionCookies(res, data.token, user);
  return res;
}
