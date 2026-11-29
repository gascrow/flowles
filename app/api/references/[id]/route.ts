import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/lib/server/backendProxy';

type Ctx = { params: Promise<{ id: string }> };
const path = (id: string) => `/api/v1/references/${encodeURIComponent(id)}`;

export const GET = async (req: NextRequest, { params }: Ctx) => {
  const { id } = await params;
  return proxyToBackend(req, path(id), 'GET');
};

export const PATCH = async (req: NextRequest, { params }: Ctx) => {
  const { id } = await params;
  return proxyToBackend(req, `${path(id)}/update`, 'POST');
};

export const DELETE = async (req: NextRequest, { params }: Ctx) => {
  const { id } = await params;
  return proxyToBackend(req, `${path(id)}/delete`, 'DELETE');
};
