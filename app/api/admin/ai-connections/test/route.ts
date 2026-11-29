import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { getFlowlessBaseUrl } from '@/lib/server/flowlessConfig';
import { recordUsage, usageFrom } from '@/lib/server/aiUsage';
import { isLocalModelId } from '@/lib/ai/models';

export const maxDuration = 120;

/** Send a tiny request to one model and report whether it answers, and how fast. */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const { model } = await req.json().catch(() => ({}));
  if (typeof model !== 'string' || !model.trim()) {
    return NextResponse.json({ error: 'Pilih model yang akan dites.' }, { status: 400 });
  }
  const started = Date.now();
  try {
    const res = await fetch(`${getFlowlessBaseUrl().replace(/\/$/, '')}/api/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${auth.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [{ role: 'user', content: 'Balas satu kata: siap' }],
        // Disable think tokens on reasoning-capable local models so the test completes quickly.
        ...(isLocalModelId(model) ? { options: { think: false } } : {}),
      }),
      signal: AbortSignal.timeout(90000),
    });
    const text = await res.text();
    const ms = Date.now() - started;
    let content = '';
    let data: any = null;
    try {
      data = JSON.parse(text);
      content = data?.choices?.[0]?.message?.content || '';
    } catch {
      // error bodies may not be JSON
    }
    recordUsage({ model, feature: 'Tes admin', outcome: res.ok && content ? 'ok' : 'failed', ms, ...usageFrom(data) });
    if (res.ok && content) return NextResponse.json({ ok: true, ms, reply: content.slice(0, 60) });
    const quota = /per day|quota|RESOURCE_EXHAUSTED/i.test(text);
    return NextResponse.json({
      ok: false,
      ms,
      error: quota ? 'Kuota harian model ini habis.' : `Model tidak menjawab (${res.status}). ${text.slice(0, 140)}`,
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, ms: Date.now() - started, error: String(err?.message || err).slice(0, 160) });
  }
}
