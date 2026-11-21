import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookies, getTokenFromRequest } from '@/lib/auth/session';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const r = await backendFetch('/api/v1/auths/', { token, timeoutMs: 6000 });
  if (r.status === 401 || r.status === 403) {
    // Token rejected (expired, DB reset, secret changed): drop the cookies so middleware stops
    // treating the browser as signed in and /login can render.
    const res = NextResponse.json({ error: 'Sesi tidak valid atau telah berakhir' }, { status: 401 });
    clearSessionCookies(res);
    return res;
  }
  // Backend down or other errors: keep the session, the user can retry.
  if (!r.ok) return backendError(r, 'Gagal memuat sesi.');

  const { id, name, email, role, profile_image_url } = r.data;
  return NextResponse.json({ user: { id, name, email, role, profile_image_url } });
}
