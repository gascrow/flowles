import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { loadReferenceDocs } from '@/lib/server/references';
import { findSlaInReferences, type SlaSuggestion } from '@/lib/references/sla';

/**
 * Deadlines for approvals without an SLA, found in the user's chosen reference documents. No AI call:
 * the sentence is matched by code and returned with its quote and article.
 */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const { steps, referenceIds } = await req.json();
    if (!Array.isArray(steps) || steps.length > 100) return NextResponse.json({ error: 'Daftar langkah tidak valid.' }, { status: 400 });
    const docs = await loadReferenceDocs(referenceIds, auth.token);
    const suggestions: SlaSuggestion[] = [];
    if (docs.length) {
      for (const s of steps) {
        if (!s || typeof s.id !== 'string' || typeof s.name !== 'string') continue;
        const found = findSlaInReferences({ id: s.id, name: s.name.slice(0, 200), actor: typeof s.actor === 'string' ? s.actor.slice(0, 120) : '' }, docs);
        if (found) suggestions.push(found);
      }
    }
    return NextResponse.json({ success: true, documents: docs.length, suggestions });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Pencarian batas waktu gagal.' }, { status: 500 });
  }
}
