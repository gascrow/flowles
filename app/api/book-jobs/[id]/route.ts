import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { cancelBookJob, dismissBookJob, getBookJob } from '@/lib/server/bookJobs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };
const notFound = () => NextResponse.json({ error: 'Impor buku tidak ditemukan atau sudah kedaluwarsa.' }, { status: 404 });

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  const job = getBookJob((await params).id, auth.user.id);
  return job ? NextResponse.json({ job }, { headers: { 'Cache-Control': 'no-store' } }) : notFound();
}

/** { action: 'cancel' } stops a running import after its current procedure; { action: 'dismiss' } hides a finished one. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (body?.action === 'cancel') {
    const job = cancelBookJob(id, auth.user.id);
    return job ? NextResponse.json({ job }) : notFound();
  }
  if (body?.action === 'dismiss') return dismissBookJob(id, auth.user.id) ? NextResponse.json({ ok: true }) : notFound();
  return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
}
