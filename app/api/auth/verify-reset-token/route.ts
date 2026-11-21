import { NextRequest, NextResponse } from 'next/server';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  if (!token) {
    return NextResponse.json({ error: 'Token reset password tidak ditemukan.' }, { status: 400 });
  }

  const r = await backendFetch('/api/v1/auths/password/verify', { method: 'POST', body: { token }, timeoutMs: 8000 });
  if (!r.ok) return backendError(r, 'Token reset password tidak valid atau sudah kedaluwarsa.');

  return NextResponse.json({ success: true, email: r.data.email });
}
