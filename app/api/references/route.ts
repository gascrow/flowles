import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/lib/server/backendProxy';

/** Reference library of the signed-in user (owner-only, enforced by the backend). */
export const GET = (req: NextRequest) => proxyToBackend(req, '/api/v1/references/', 'GET');

export const POST = (req: NextRequest) => proxyToBackend(req, '/api/v1/references/create', 'POST');
