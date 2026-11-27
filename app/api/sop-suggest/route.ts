import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { createFlowlessLlm } from '@/lib/server/llm';
import { SUGGEST_SCHEMA, buildSuggestPrompt, cleanSuggestion, currentSection, nextStepNumber } from '@/lib/sop/writingAid';
import { protectSopText } from '@/lib/server/sopPrivacy';

export const maxDuration = 60;

/** Suggest the next sentence of the SOP the user is writing (shown as grey text; Tab accepts it). */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { text: rawText, model } = await req.json();
    if (typeof rawText !== 'string' || !rawText.trim()) return NextResponse.json({ suggestion: '' });
    const text = await protectSopText(rawText, req.signal);
    const llm = await createFlowlessLlm({ schema: SUGGEST_SCHEMA as unknown as Record<string, unknown>, schemaName: 'suggestion', signal: req.signal, preferredModel: model });
    if (!llm) return NextResponse.json({ error: 'Model AI belum dikonfigurasi oleh admin.' }, { status: 503 });
    const raw = await llm.call([{ role: 'user', content: buildSuggestPrompt(text, currentSection(text), nextStepNumber(text)) }]);
    if (!raw) return NextResponse.json({ error: 'Model AI sedang tidak tersedia.' }, { status: 502 });
    let suggestion = '';
    try {
      suggestion = String(JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')).suggestion || '');
    } catch {
      suggestion = raw;
    }
    return NextResponse.json({ suggestion: cleanSuggestion(suggestion), engine: llm.usedModel() });
  } catch (err: any) {
    if (req.signal.aborted) return NextResponse.json({ error: 'Dibatalkan.' }, { status: 499 });
    return NextResponse.json({ error: err?.message || 'Saran gagal dibuat.' }, { status: 500 });
  }
}
