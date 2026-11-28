import { NextRequest, NextResponse } from 'next/server';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const newPassword = typeof body.new_password === 'string' ? body.new_password : '';

  if (!email || !code || !newPassword) {
    return NextResponse.json({ error: 'Email, kode, dan password baru wajib diisi.' }, { status: 400 });
  }
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: 'Kode harus 6 digit angka.' }, { status: 400 });
  }
  if (newPassword.length < 8) {
    return NextResponse.json({ error: 'Password minimal 8 karakter.' }, { status: 400 });
  }

  const r = await backendFetch('/api/v1/auths/password/reset', {
    method: 'POST',
    body: { email, code, new_password: newPassword },
    timeoutMs: 8000,
  });
  if (!r.ok) return backendError(r, 'Gagal mereset password.');

  return NextResponse.json({
    success: true,
    message: 'Password berhasil diubah. Silakan login dengan password baru Anda.',
  });
}
