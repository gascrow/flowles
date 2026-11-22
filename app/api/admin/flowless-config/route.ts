import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessConfigStatus, writeFlowlessConfig } from '@/lib/server/flowlessConfig';
import { requireUser } from '@/lib/auth/session';
import { backendFetch } from '@/lib/server/backendProxy';

export async function GET(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json(await getFlowlessConfigStatus());
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();
    const apiToken = typeof body.apiToken === 'string' ? body.apiToken.trim() : '';
    const modelId = typeof body.modelId === 'string' ? body.modelId.trim() : '';

    if (!apiToken || !modelId) {
      return NextResponse.json({ error: 'apiToken dan modelId wajib diisi.' }, { status: 400 });
    }

    // The stored token must itself be an admin token (GET /openai/config is admin-only).
    const check = await backendFetch('/openai/config', { token: apiToken, timeoutMs: 10000 });
    if (check.status === 503) {
      return NextResponse.json(
        { error: 'Backend tidak terjangkau. Cek FLOWLESS_BASE_URL dan server :8080.' },
        { status: 503 }
      );
    }
    if (!check.ok) {
      return NextResponse.json(
        { error: 'Token bukan admin atau ditolak backend (GET /openai/config).' },
        { status: 403 }
      );
    }

    await writeFlowlessConfig({ apiToken, modelId });
    return NextResponse.json(await getFlowlessConfigStatus());
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
