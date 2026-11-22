import { NextRequest, NextResponse } from 'next/server';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!email) {
    return NextResponse.json({ error: 'Email wajib diisi.' }, { status: 400 });
  }

  const r = await backendFetch('/api/v1/auths/password/forgot', { method: 'POST', body: { email }, timeoutMs: 8000 });
  if (!r.ok) return backendError(r, 'Gagal memproses permintaan reset password.');

  return NextResponse.json({
    success: true,
    message: r.data.message || 'Instruksi reset password telah dikirim ke email Anda.',
  });
}
