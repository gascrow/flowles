import { NextRequest, NextResponse } from 'next/server';
import {
  getFlowlessBaseUrl,
  getFlowlessConfigStatus,
  writeFlowlessConfig,
} from '@/lib/server/flowlessConfig';

export async function GET() {
  const status = await getFlowlessConfigStatus();
  return NextResponse.json(status);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const apiToken =
      typeof body.apiToken === 'string' ? body.apiToken.trim() : '';
    const modelId =
      typeof body.modelId === 'string' ? body.modelId.trim() : '';

    if (!apiToken || !modelId) {
      return NextResponse.json(
        { error: 'apiToken dan modelId wajib diisi.' },
        { status: 400 }
      );
    }

    const base = getFlowlessBaseUrl().replace(/\/$/, '');
    let upstream: Response;
    try {
      upstream = await fetch(`${base}/openai/config`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiToken}` },
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      return NextResponse.json(
        { error: 'Backend tidak terjangkau. Cek FLOWLESS_BASE_URL dan server :8080.' },
        { status: 503 }
      );
    }

    if (!upstream.ok) {
      return NextResponse.json(
        {
          error:
            'Token bukan admin atau ditolak backend (GET /openai/config).',
        },
        { status: 403 }
      );
    }

    await writeFlowlessConfig({ apiToken, modelId });
    const status = await getFlowlessConfigStatus();
    return NextResponse.json(status);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
