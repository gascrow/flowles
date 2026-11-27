import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { createFlowlessLlm } from '@/lib/server/llm';
import { AUTOFILL_SCHEMA, buildAutofillPrompt, parseAutofill } from '@/lib/sop/autofill';
import type { SopRow, SopTemplate } from '@/lib/sop/document';
import { loadReferenceDocs } from '@/lib/server/references';
import { relevantLegalBasis } from '@/lib/references/legal';
import { protectSopText } from '@/lib/server/sopPrivacy';

export const maxDuration = 300;

/** Propose SOP document fields (identity, quality standards per step) from the SOP text with the LLM. */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const { narrative: narrativeRaw, rows, template, referenceIds, model } = await req.json();
    if (typeof narrativeRaw !== 'string' || !narrativeRaw.trim()) {
      return NextResponse.json({ error: 'Naskah SOP kosong; isi panel Docs terlebih dahulu.' }, { status: 400 });
    }
    const narrative = await protectSopText(narrativeRaw, req.signal);
    if (!Array.isArray(rows) || rows.length === 0 || rows.length > 200) {
      return NextResponse.json({ error: 'Daftar langkah tidak valid.' }, { status: 400 });
    }
    const safeRows: SopRow[] = rows.map((r: any, i: number) => ({
      elementId: String(r.elementId || i),
      no: Number(r.no) || i + 1,
      kind: r.kind === 'keputusan' ? 'keputusan' : 'kegiatan',
      kegiatan: String(r.kegiatan || '').slice(0, 300),
      pelaksana: String(r.pelaksana || '').slice(0, 120),
      kelengkapan: '',
      waktu: String(r.waktu || '').slice(0, 60),
      output: '',
      keterangan: '',
    }));
    const tpl: SopTemplate = template === 'global' ? 'global' : 'permenpan';

    const llm = await createFlowlessLlm({ schema: AUTOFILL_SCHEMA as unknown as Record<string, unknown>, schemaName: 'sop_document', signal: req.signal, preferredModel: model });
    if (!llm) return NextResponse.json({ error: 'Model AI belum dikonfigurasi oleh admin.' }, { status: 503 });

    // Legal basis from the reference documents chosen in the chat (only those relevant to this SOP).
    const docs = await loadReferenceDocs(referenceIds, auth.token);
    const library = relevantLegalBasis(narrative, docs).map((b) => b.title);

    const raw = await llm.call([{ role: 'user', content: buildAutofillPrompt(narrative.slice(0, 20000), safeRows, tpl, library) }]);
    const result = parseAutofill(raw, safeRows, narrative, library);
    if (!result) return NextResponse.json({ error: 'AI tidak memberi jawaban yang dapat dipakai. Coba lagi.' }, { status: 502 });
    return NextResponse.json({ success: true, engine: llm.usedModel(), ...result });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Isi otomatis gagal.' }, { status: 500 });
  }
}
