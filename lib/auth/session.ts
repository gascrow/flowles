import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';

export const AUTH_COOKIE_NAME = 'flowles_token';
export const ROLE_COOKIE_NAME = 'flowles_role';
export const USER_COOKIE_NAME = 'flowles_user';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user' | 'pending' | string;
  profile_image_url?: string;
}

export function getTokenFromRequest(req: NextRequest): string | null {
  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.substring(7).trim();
  }

  return null;
}

export async function getTokenFromCookies(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(AUTH_COOKIE_NAME)?.value || null;
  } catch {
    return null;
  }
}

export async function fetchCurrentUser(token: string): Promise<AuthUser | null> {
  if (!token) return null;
  try {
    const base = getFlowlessBaseUrl().replace(/\/$/, '');
    const res = await fetch(`${base}/api/v1/auths/`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      role: data.role,
      profile_image_url: data.profile_image_url,
    };
  } catch {
    return null;
  }
}

/**
 * Guard for API routes (middleware only covers pages). Verifies the session with the backend.
 * Returns the caller, or a 401/403 response to return as-is. Pending accounts are rejected.
 */
export async function requireUser(
  req: NextRequest,
  opts: { admin?: boolean } = {}
): Promise<{ token: string; user: AuthUser } | NextResponse> {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }
  const user = await fetchCurrentUser(token);
  if (!user) {
    return NextResponse.json({ error: 'Sesi tidak valid atau telah berakhir' }, { status: 401 });
  }
  const allowed = opts.admin ? user.role === 'admin' : user.role === 'admin' || user.role === 'user';
  if (!allowed) {
    const error = opts.admin ? 'Akses ditolak. Khusus Administrator.' : 'Akun belum disetujui Administrator.';
    return NextResponse.json({ error }, { status: 403 });
  }
  return { token, user };
}

export function setSessionCookies(
  res: NextResponse,
  token: string,
  user: AuthUser,
  maxAge = 60 * 60 * 24 * 7 // 7 days
) {
  const isProd = process.env.NODE_ENV === 'production';

  res.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge,
  });

  res.cookies.set({
    name: ROLE_COOKIE_NAME,
    value: user.role,
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge,
  });

  res.cookies.set({
    name: USER_COOKIE_NAME,
    value: encodeURIComponent(JSON.stringify(user)),
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: '',
    httpOnly: true,
    path: '/',
    maxAge: 0,
  });

  res.cookies.set({
    name: ROLE_COOKIE_NAME,
    value: '',
    httpOnly: false,
    path: '/',
    maxAge: 0,
  });

  res.cookies.set({
    name: USER_COOKIE_NAME,
    value: '',
    httpOnly: false,
    path: '/',
    maxAge: 0,
  });
}

