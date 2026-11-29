import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/lib/server/backendProxy';

type Ctx = { params: Promise<{ id: string }> };
const path = (id: string) => `/api/v1/diagram-folders/${encodeURIComponent(id)}`;

export const PATCH = async (req: NextRequest, { params }: Ctx) => proxyToBackend(req, `${path((await params).id)}/update`, 'POST');

export const DELETE = async (req: NextRequest, { params }: Ctx) => proxyToBackend(req, `${path((await params).id)}/delete`, 'DELETE');
