import { NextRequest, NextResponse } from 'next/server';
import { readFlowlessConfig } from '@/lib/server/flowlessConfig';
import { requireUser } from '@/lib/auth/session';
import { backendFetch } from '@/lib/server/backendProxy';

export async function GET(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const cfg = await readFlowlessConfig();
  if (!cfg.apiToken) {
    return NextResponse.json({ error: 'FLOWLESS belum dikonfigurasi.' }, { status: 401 });
  }

  // /api/models lists every connection (OpenAI-compatible and Ollama); /openai/models only the former.
  let r = await backendFetch('/api/models', { token: cfg.apiToken });
  if (!r.ok && r.status !== 503) r = await backendFetch('/openai/models', { token: cfg.apiToken });
  if (r.status === 503) {
    return NextResponse.json({ error: 'Backend tidak terjangkau.' }, { status: 503 });
  }
  if (!r.ok) {
    return NextResponse.json(
      { error: `Gagal mengambil model (${r.status}).` },
      { status: r.status === 401 || r.status === 403 ? 401 : 502 }
    );
  }

  const rows = Array.isArray(r.data?.data) ? r.data.data : [];
  const models = rows
    .map((row: { id?: unknown }) => (typeof row?.id === 'string' ? row.id : null))
    .filter((id: string | null): id is string => Boolean(id));

  return NextResponse.json({ models });
}
