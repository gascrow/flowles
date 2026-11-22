import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

type Ctx = { params: { id: string } };

export async function POST(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const r = await backendFetch(`/api/v1/users/${encodeURIComponent(params.id)}/update`, {
    method: 'POST',
    token: auth.token,
    body,
    timeoutMs: 10000,
  });
  if (!r.ok) return backendError(r, 'Gagal memperbarui pengguna.');
  return NextResponse.json({ success: true, user: r.data });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const r = await backendFetch(`/api/v1/users/${encodeURIComponent(params.id)}`, {
    method: 'DELETE',
    token: auth.token,
    timeoutMs: 10000,
  });
  if (!r.ok) return backendError(r, 'Gagal menghapus pengguna.');
  return NextResponse.json({ success: true });
}
