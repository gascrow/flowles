import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { PipelineLog } from '@/lib/ai/pipelineLog';
import { respond } from '@/lib/server/ndjson';
import { generateProcess } from '@/lib/server/generateProcess';

export const maxDuration = 300;

/**
 * SOP → BPMN. With `stream: true` in the body, the process log is streamed line by line while the
 * pipeline runs (model call, validation, quality, each repair round, normalization, bpmnlint).
 */
export async function POST(req: NextRequest) {
  // Uses the admin's stored LLM token, so only approved users may call it.
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Permintaan tidak valid.' }, { status: 400 });
  }
  const narrative = body?.narrative;
  if (typeof narrative !== 'string' || !narrative.trim()) {
    return NextResponse.json({ error: 'Naskah narasi SOP tidak boleh kosong.' }, { status: 400 });
  }
  const log = new PipelineLog();
  try {
    return await respond(log, body.stream === true, () => generateProcess({ narrative, token: auth.token, signal: req.signal, body }, log));
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan saat memproses SOP.' }, { status: 500 });
  }
}
