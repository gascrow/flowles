import { NextRequest, NextResponse } from 'next/server';
import {
  getTokenFromRequest,
  fetchCurrentUser,
  clearSessionCookies,
} from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) {
    const res = NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
    clearSessionCookies(res);
    return res;
  }

  const user = await fetchCurrentUser(token);
  if (!user) {
    const res = NextResponse.json(
      { error: 'Sesi tidak valid atau telah berakhir' },
      { status: 401 }
    );
    clearSessionCookies(res);
    return res;
  }

  return NextResponse.json({ user });
}

