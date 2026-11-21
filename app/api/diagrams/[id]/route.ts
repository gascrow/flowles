import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/lib/server/backendProxy';

type Ctx = { params: { id: string } };
const path = (id: string) => `/api/v1/diagrams/${encodeURIComponent(id)}`;

export const GET = (req: NextRequest, { params }: Ctx) => proxyToBackend(req, path(params.id), 'GET');

export const PATCH = (req: NextRequest, { params }: Ctx) =>
  proxyToBackend(req, `${path(params.id)}/update`, 'POST');

export const DELETE = (req: NextRequest, { params }: Ctx) =>
  proxyToBackend(req, `${path(params.id)}/delete`, 'DELETE');
