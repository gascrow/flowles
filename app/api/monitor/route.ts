import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { processKey } from '@/lib/bpmn/processKey';
import { createEngineClient } from '@/lib/engine/camunda';
import { rowsFromCamundaHistory } from '@/lib/engine/monitor';

export const dynamic = 'force-dynamic';

const ENGINE_URL = (process.env.CAMUNDA_URL || 'http://localhost:8090/engine-rest').replace(/\/$/, '');

/**
 * Pantau SLA: step executions of this SOP's process from the engine history (Camunda 7 / AlurKerja).
 * Returns the raw rows; the analysis against the diagram runs in the browser, like an uploaded log.
 */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  const { name } = await req.json().catch(() => ({}));
  const key = processKey(typeof name === 'string' ? name : '');
  const client = createEngineClient(ENGINE_URL, 15000);
  const version = await client.version();
  if (!version) {
    return NextResponse.json({ error: `Engine tidak terjangkau di ${ENGINE_URL}. Unggah log CSV dari AlurKerja, atau jalankan engine.`, unreachable: true }, { status: 503 });
  }
  try {
    const acts = await client.api(`/history/activity-instance?processDefinitionKey=${encodeURIComponent(key)}&sortBy=startTime&sortOrder=asc&maxResults=5000`);
    return NextResponse.json({ engine: `Camunda ${version}`, processKey: key, rows: rowsFromCamundaHistory(acts) });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Gagal membaca riwayat engine.' }, { status: 502 });
  }
}
