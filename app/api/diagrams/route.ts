import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/lib/server/backendProxy';

export const GET = (req: NextRequest) => proxyToBackend(req, '/api/v1/diagrams/', 'GET');

export const POST = (req: NextRequest) => proxyToBackend(req, '/api/v1/diagrams/create', 'POST');
