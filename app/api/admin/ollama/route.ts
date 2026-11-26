import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { SUGGESTED_MODELS, ollamaJson, ollamaUrl, refreshBackendModels, validModelName } from '@/lib/server/ollamaAdmin';

export const dynamic = 'force-dynamic';

/**
 * Admin > Koneksi AI > Model lokal: status of the on-premise Ollama server, installed models, models
 * loaded in memory. POST runs one action: pull (streams download progress), delete, load, unload.
 */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;
  const server = await ollamaUrl(auth.token);
  if (!server) return NextResponse.json({ reachable: false, enabled: false, url: '', models: [], running: [], suggested: SUGGESTED_MODELS });
  try {
    const [version, tags, ps] = await Promise.all([
      ollamaJson(server.url, '/api/version'),
      ollamaJson(server.url, '/api/tags'),
      ollamaJson(server.url, '/api/ps'),
    ]);
    return NextResponse.json({
      reachable: true,
      enabled: server.enabled,
      url: server.url,
      version: version?.version || '',
      models: (tags?.models || []).map((m: any) => ({
        name: m.name,
        size: m.size,
        parameters: m.details?.parameter_size || '',
        quantization: m.details?.quantization_level || '',
        modifiedAt: m.modified_at,
      })),
      running: (ps?.models || []).map((m: any) => ({ name: m.name, size: m.size, sizeVram: m.size_vram, expiresAt: m.expires_at })),
      suggested: SUGGESTED_MODELS,
    });
  } catch (err) {
    return NextResponse.json({
      reachable: false,
      enabled: server.enabled,
      url: server.url,
      error: err instanceof Error ? err.message : String(err),
      models: [],
      running: [],
      suggested: SUGGESTED_MODELS,
    });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;
  const body = await req.json().catch(() => ({}));
  const model = validModelName(body.model);
  if (!model) return NextResponse.json({ error: 'Nama model tidak valid, contoh: qwen2.5:7b' }, { status: 400 });
  const server = await ollamaUrl(auth.token);
  if (!server) return NextResponse.json({ error: 'Alamat server Ollama belum diatur di koneksi on-premise.' }, { status: 400 });

  try {
    switch (body.action) {
      case 'pull': {
        // Download progress is streamed to the browser as NDJSON lines from Ollama.
        const upstream = await fetch(`${server.url}/api/pull`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, stream: true }),
          signal: req.signal,
        });
        if (!upstream.ok || !upstream.body) return NextResponse.json({ error: `Ollama menolak unduhan (${upstream.status}).` }, { status: 502 });
        const reader = upstream.body.getReader();
        const stream = new ReadableStream({
          async pull(controller) {
            const { done, value } = await reader.read();
            if (done) {
              await refreshBackendModels(auth.token).catch(() => undefined);
              controller.close();
              return;
            }
            controller.enqueue(value);
          },
          cancel() {
            reader.cancel().catch(() => undefined);
          },
        });
        return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' } });
      }
      case 'delete':
        await ollamaJson(server.url, '/api/delete', { method: 'DELETE', body: JSON.stringify({ model }) });
        await refreshBackendModels(auth.token);
        return NextResponse.json({ success: true });
      case 'load':
        // An empty prompt loads the model into memory and keeps it warm for 30 minutes.
        await ollamaJson(server.url, '/api/generate', { method: 'POST', body: JSON.stringify({ model, prompt: '', keep_alive: '30m' }), timeoutMs: 180000 });
        return NextResponse.json({ success: true });
      case 'unload':
        await ollamaJson(server.url, '/api/generate', { method: 'POST', body: JSON.stringify({ model, prompt: '', keep_alive: 0 }), timeoutMs: 30000 });
        return NextResponse.json({ success: true });
      default:
        return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
    }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
