import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/lib/server/backendProxy';

export const maxDuration = 30;

/** List the user's Knowledge collections from the backend (proxied with the session token). */
export async function GET(req: NextRequest) {
  return proxyToBackend(req, '/api/v1/knowledge/', 'GET');
}
