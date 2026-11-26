import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { writeModelChoice } from '@/lib/server/flowlessConfig';

/** Save the main model and the ordered backup models used by Flowles. */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const modelId = typeof body.modelId === 'string' ? body.modelId.trim() : '';
  const fallbacks: string[] = Array.isArray(body.fallbackModels)
    ? body.fallbackModels.filter((m: unknown) => typeof m === 'string' && m.trim()).slice(0, 5)
    : [];
  if (!modelId) return NextResponse.json({ error: 'Model utama wajib dipilih.' }, { status: 400 });
  await writeModelChoice(modelId, fallbacks, body.allowLocalModels !== false);
  return NextResponse.json({ success: true });
}
