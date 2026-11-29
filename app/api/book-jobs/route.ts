import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { BookJobError, listBookJobs, startBookJob } from '@/lib/server/bookJobs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_BODY_CHARS = 4_000_000;

/** This user's book imports: running ones and those finished in the last hours. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ jobs: listBookJobs(auth.user.id) }, { headers: { 'Cache-Control': 'no-store' } });
}

/** Starts a background import: { bookName, folderId, teamId, rows: [{ title, text }] }. */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  const raw = await req.text();
  if (raw.length > MAX_BODY_CHARS) return NextResponse.json({ error: 'Buku SOP terlalu besar untuk satu impor.' }, { status: 413 });
  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Permintaan tidak valid.' }, { status: 400 });
  }
  const rows = Array.isArray(body?.rows)
    ? body.rows
        .filter((r: any) => r && typeof r.text === 'string' && typeof r.title === 'string')
        .map((r: any) => ({ title: r.title.trim(), text: r.text }))
    : [];
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : null);
  try {
    const job = startBookJob({
      userId: auth.user.id,
      token: auth.token,
      teamId: str(body.teamId),
      folderId: str(body.folderId),
      bookName: str(body.bookName) || 'Buku SOP',
      rows,
      options: typeof body.model === 'string' ? { model: body.model } : {},
    });
    return NextResponse.json({ job }, { status: 202 });
  } catch (err) {
    if (err instanceof BookJobError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Gagal memulai impor buku.' }, { status: 500 });
  }
}
