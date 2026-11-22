import { NextRequest, NextResponse } from 'next/server';
import { setSessionCookies, AuthUser } from '@/lib/auth/session';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name || !email || !password) {
    return NextResponse.json({ error: 'Nama, email, dan password wajib diisi.' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password minimal 8 karakter.' }, { status: 400 });
  }

  const r = await backendFetch('/api/v1/auths/signup', {
    method: 'POST',
    body: { name, email, password },
    timeoutMs: 10000,
  });
  if (!r.ok) return backendError(r, 'Pendaftaran gagal.');

  const data = r.data;
  const user: AuthUser = {
    id: data.id,
    name: data.name || name,
    email: data.email || email,
    role: data.role || 'pending',
    profile_image_url: data.profile_image_url,
  };

  // Pending accounts wait for admin approval; no session yet.
  if (user.role === 'pending') {
    return NextResponse.json({
      success: true,
      pending: true,
      message: 'Pendaftaran berhasil! Akun Anda sedang menunggu persetujuan Administrator sebelum dapat masuk.',
    });
  }

  // First user becomes admin and is signed in right away.
  const res = NextResponse.json({
    success: true,
    user,
    redirectTo: user.role === 'admin' ? '/admin' : '/dashboard',
    message: user.role === 'admin' ? 'Akun Administrator pertama berhasil dibuat!' : 'Pendaftaran berhasil!',
  });
  if (data.token) {
    setSessionCookies(res, data.token, user);
  }
  return res;
}
