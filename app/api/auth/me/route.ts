import { NextRequest, NextResponse } from 'next/server';
import { getTokenFromRequest, fetchCurrentUser } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const user = await fetchCurrentUser(token);
  if (!user) {
    return NextResponse.json({ error: 'Sesi tidak valid atau telah berakhir' }, { status: 401 });
  }

  return NextResponse.json({ user });
}

