import { NextResponse } from 'next/server';
import { readFlowlessConfig } from '@/lib/server/flowlessConfig';

export async function GET() {
  const cfg = await readFlowlessConfig();
  if (!cfg.apiToken) {
    return NextResponse.json(
      { error: 'FLOWLESS belum dikonfigurasi.' },
      { status: 401 }
    );
  }

  const base = cfg.baseUrl.replace(/\/$/, '');
  let upstream: Response;
  try {
    upstream = await fetch(`${base}/openai/models`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cfg.apiToken}` },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return NextResponse.json(
      { error: 'Backend tidak terjangkau.' },
      { status: 503 }
    );
  }

  if (!upstream.ok) {
    return NextResponse.json(
      { error: `Gagal mengambil model (${upstream.status}).` },
      { status: upstream.status === 401 || upstream.status === 403 ? 401 : 502 }
    );
  }

  const data = await upstream.json();
  const rows = Array.isArray(data?.data) ? data.data : [];
  const models = rows
    .map((row: { id?: unknown }) =>
      typeof row?.id === 'string' ? row.id : null
    )
    .filter((id: string | null): id is string => Boolean(id));

  return NextResponse.json({ models });
}
