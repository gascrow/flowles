import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';
import { setSessionCookies, AuthUser } from '@/lib/auth/session';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const base = getFlowlessBaseUrl().replace(/\/$/, '');
    let upstream: Response;
    try {
      upstream = await fetch(`${base}/api/v1/auths/signin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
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
      const detail = data?.detail || 'Email atau password salah.';
      return NextResponse.json({ error: detail }, { status: upstream.status });
    }

    // Backend returns token and user info
    const token = data.token;
    if (!token) {
      return NextResponse.json(
        { error: 'Gagal mendapatkan token autentikasi.' },
        { status: 500 }
      );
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
      token,
      redirectTo: user.role === 'admin' ? '/admin' : '/tools',
    });

    setSessionCookies(res, token, user);
    return res;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

