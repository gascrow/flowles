import type { PipelineEvent } from '../ai/pipelineLog';

/**
 * Read a pipeline response: a stream of log lines and a final result (see lib/server/ndjson.ts), or a
 * plain JSON body from an older server. Log lines are passed to `onLog` as they arrive.
 */
export async function readPipeline(res: Response, onLog?: (event: PipelineEvent) => void): Promise<{ ok: boolean; status: number; body: any }> {
  const type = res.headers.get('content-type') || '';
  if (!type.includes('ndjson') || !res.body) {
    const body = await res.json().catch(() => ({}));
    if (Array.isArray(body?.log)) body.log.forEach((e: PipelineEvent) => onLog?.(e));
    return { ok: res.ok, status: res.status, body };
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result: { status: number; body: any } | null = null;
  const handle = (line: string) => {
    if (!line.trim()) return;
    let msg: any;
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    if (msg?.type === 'log' && msg.event) onLog?.(msg.event);
    else if (msg?.type === 'result') result = { status: Number(msg.status) || 500, body: msg.body || {} };
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      handle(buffer.slice(0, nl));
      buffer = buffer.slice(nl + 1);
    }
  }
  handle(buffer);
  const final = result as { status: number; body: any } | null;
  if (!final) return { ok: false, status: 502, body: { error: 'Server berhenti sebelum selesai.' } };
  return { ok: final.status >= 200 && final.status < 300, status: final.status, body: final.body };
}
