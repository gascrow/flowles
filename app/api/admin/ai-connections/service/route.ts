import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch } from '@/lib/server/backendProxy';
import { mintServiceToken } from '@/lib/server/aiConnections';
import { tokenExpiry, writeServiceToken } from '@/lib/server/flowlessConfig';

/**
 * "Hubungkan layanan": Flowles mints its own service token with the signed-in admin's session and
 * stores it on the server. No token is copied by hand or kept in .env; it is never sent to the browser.
 */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const minted = await mintServiceToken(backendFetch, auth.token);
  if ('error' in minted) return NextResponse.json({ error: minted.error }, { status: minted.status });
  const expiresAt = minted.expiresAt || tokenExpiry(minted.token);
  await writeServiceToken(minted.token, expiresAt);
  return NextResponse.json({ success: true, expiresAt, longLived: minted.longLived });
}
