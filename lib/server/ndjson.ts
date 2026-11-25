import { NextResponse } from 'next/server';
import type { PipelineLog } from '../ai/pipelineLog';

/** What a pipeline route produces: an HTTP status and a JSON body. */
export interface RouteResult {
  status: number;
  body: Record<string, unknown>;
}

/**
 * Send a pipeline route either as plain JSON, or (when the browser asks for it) as a stream of
 * newline-delimited JSON: one {"type":"log"} line per log event the moment it happens, then one
 * {"type":"result"} line with the status and body. The log lines are real pipeline steps.
 */
export function respond(log: PipelineLog, stream: boolean, run: () => Promise<RouteResult>): Response | Promise<Response> {
  if (!stream) {
    return run().then((r) => NextResponse.json({ ...r.body, log: log.events }, { status: r.status }));
  }
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
        } catch {
          // the browser went away (Stop): nothing to send to
        }
      };
      log.events.forEach((event) => send({ type: 'log', event }));
      log.listener = (event) => send({ type: 'log', event });
      try {
        const r = await run();
        send({ type: 'result', status: r.status, body: r.body });
      } catch (err) {
        send({ type: 'result', status: 500, body: { error: err instanceof Error ? err.message : 'Terjadi kesalahan.' } });
      } finally {
        log.listener = undefined;
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });
  return new Response(body, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' },
  });
}
