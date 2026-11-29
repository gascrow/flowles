import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { getSopJob, queuePosition } from '@/lib/server/sopJobs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Status of a background SOP upload: progress while it runs, then the result or the error. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  const job = getSopJob(id, auth.user.id);
  if (!job) return NextResponse.json({ error: 'Proses unggah tidak ditemukan atau sudah kedaluwarsa.' }, { status: 404 });
  return NextResponse.json(
    {
      status: job.status,
      progress: job.progress,
      ...(job.status === 'queued' ? { position: queuePosition(job.id) } : {}),
      ...(job.result ? { result: job.result } : {}),
      ...(job.error ? { error: job.error.message, errorStatus: job.error.status } : {}),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
