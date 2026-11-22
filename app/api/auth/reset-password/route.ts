import { NextRequest, NextResponse } from 'next/server';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const newPassword = typeof body.new_password === 'string' ? body.new_password : '';

  if (!token || !newPassword) {
    return NextResponse.json({ error: 'Token dan password baru wajib diisi.' }, { status: 400 });
  }
  if (newPassword.length < 8) {
    return NextResponse.json({ error: 'Password minimal 8 karakter.' }, { status: 400 });
  }

  const r = await backendFetch('/api/v1/auths/password/reset', {
    method: 'POST',
    body: { token, new_password: newPassword },
    timeoutMs: 8000,
  });
  if (!r.ok) return backendError(r, 'Gagal mereset password.');

  return NextResponse.json({
    success: true,
    message: 'Password berhasil diubah. Silakan login dengan password baru Anda.',
  });
}
