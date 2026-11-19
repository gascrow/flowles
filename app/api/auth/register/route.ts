import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';
import { setSessionCookies, AuthUser } from '@/lib/auth/session';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Nama, email, dan password wajib diisi.' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password minimal 8 karakter.' },
        { status: 400 }
      );
    }

    const base = getFlowlessBaseUrl().replace(/\/$/, '');
    let upstream: Response;
    try {
      upstream = await fetch(`${base}/api/v1/auths/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      return NextResponse.json(
        { error: 'Backend auth tidak dapat dihubungi. Pastikan server Flowles aktif di port 8080.' },
        { status: 503 }
      );
    }

    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      const detail = data?.detail || 'Pendaftaran gagal.';
      return NextResponse.json({ error: detail }, { status: upstream.status });
    }

    const user: AuthUser = {
      id: data.id,
      name: data.name || name,
      email: data.email || email,
      role: data.role || 'pending',
      profile_image_url: data.profile_image_url,
    };

    // If the registered user is 'pending' (waiting admin approval):
    if (user.role === 'pending') {
      return NextResponse.json({
        success: true,
        pending: true,
        message: 'Pendaftaran berhasil! Akun Anda sedang menunggu persetujuan Administrator sebelum dapat masuk.',
      });
    }

    // If first user, they become admin and get automatic signin session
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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

