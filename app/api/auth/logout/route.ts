import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';
import { clearSessionCookies, getTokenFromRequest } from '@/lib/auth/session';

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (token) {
    try {
      const base = getFlowlessBaseUrl().replace(/\/$/, '');
      await fetch(`${base}/api/v1/auths/signout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(3000),
      }).catch(() => {});
    } catch {
      // ignore
    }
  }

  const res = NextResponse.json({ success: true, redirectTo: '/login' });
  clearSessionCookies(res);
  return res;
}

