import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { readUsage, summarizeUsage } from '@/lib/server/aiUsage';

export const dynamic = 'force-dynamic';

/** Admin dashboard > Pemakaian AI: model calls of the last 7, 14 or 30 days, cloud and local. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;
  const asked = Number(req.nextUrl.searchParams.get('days'));
  const days = [7, 14, 30].includes(asked) ? asked : 14;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const since = start.getTime() - (days - 1) * 86400000;
  return NextResponse.json(summarizeUsage(await readUsage(since), days));
}
