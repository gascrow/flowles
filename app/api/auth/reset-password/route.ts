import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const newPassword = typeof body.new_password === 'string' ? body.new_password : '';

    if (!token || !newPassword) {
      return NextResponse.json(
        { error: 'Token dan password baru wajib diisi.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: 'Password minimal 8 karakter.' },
        { status: 400 }
      );
    }

    const base = getFlowlessBaseUrl().replace(/\/$/, '');
    let upstream: Response;
    try {
      upstream = await fetch(`${base}/api/v1/auths/password/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, new_password: newPassword }),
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
        { error: data.detail || 'Gagal mereset password.' },
        { status: upstream.status }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Password berhasil diubah. Silakan login dengan password baru Anda.',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

