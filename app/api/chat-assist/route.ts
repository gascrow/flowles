import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { createFlowlessLlm } from '@/lib/server/llm';
import {
  ASSISTANT_JSON_SCHEMA,
  AssistantTurn,
  MAX_SOP_CHARS,
  MAX_SUMMARY_CHARS,
  MAX_TURNS,
  MAX_TURN_CHARS,
  buildAssistantPrompt,
  parseAssistantReply,
} from '@/lib/ai/assistant';
import { PipelineLog } from '@/lib/ai/pipelineLog';
import { loadReferenceDocs } from '@/lib/server/references';
import { retrieveSources, sourcesBlock, verifyCitations } from '@/lib/references/retrieve';
import { protectSopText } from '@/lib/server/sopPrivacy';

export const maxDuration = 120;

/**
 * Chat with the assistant about the SOP and the current diagram. Returns an answer and, at most, a
 * proposed action ("generate" or "refine") that the user must confirm in the chat; nothing is changed here.
 */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();
    const turns: AssistantTurn[] = (Array.isArray(body?.turns) ? body.turns : [])
      .filter((t: any) => t && (t.sender === 'user' || t.sender === 'assistant') && typeof t.content === 'string' && t.content.trim())
      .slice(-MAX_TURNS)
      .map((t: any) => ({ sender: t.sender, content: String(t.content).slice(0, MAX_TURN_CHARS) }));
    if (!turns.length || turns[turns.length - 1].sender !== 'user') {
      return NextResponse.json({ error: 'Pesan pengguna kosong.' }, { status: 400 });
    }
    const sopRaw = typeof body?.sop === 'string' ? body.sop.slice(0, MAX_SOP_CHARS) : '';
    const sop = sopRaw ? await protectSopText(sopRaw, req.signal) : '';
    const diagramSummary = typeof body?.diagramSummary === 'string' ? body.diagramSummary.slice(0, MAX_SUMMARY_CHARS) : '';
    const orgType = body?.orgType === 'pemerintah' || body?.orgType === 'perusahaan' ? body.orgType : null;

    const log = new PipelineLog();
    // Reference library: the sections most relevant to the latest question become numbered sources.
    const docs = await loadReferenceDocs(body?.referenceIds, auth.token);
    const question = turns.filter((t) => t.sender === 'user').slice(-2).map((t) => t.content).join('\n');
    const sources = docs.length ? retrieveSources(question, docs, 5) : [];
    if (docs.length) {
      log.log(
        'referensi',
        sources.length
          ? `${sources.length} bagian relevan dari ${docs.length} dokumen: ${sources.map((s) => `${s.id} ${s.title} (${s.locator})`).join('; ')}`
          : `tidak ada bagian yang cocok di ${docs.length} dokumen referensi`,
        sources.length ? 'ok' : 'warn'
      );
    }
    log.log('asisten', `konteks: ${turns.length} pesan${sop ? `, naskah SOP ${sop.split(/\s+/).length} kata` : ''}${diagramSummary ? ', ringkasan diagram' : ''}`);
    const llm = await createFlowlessLlm({
      schema: ASSISTANT_JSON_SCHEMA as unknown as Record<string, unknown>,
      schemaName: 'assistant',
      signal: req.signal,
      onEvent: log.onLlmEvent,
      preferredModel: body?.model,
    });
    if (!llm) {
      return NextResponse.json({
        engine: 'Tanpa AI',
        reply:
          'Model AI belum dikonfigurasi oleh admin, jadi fitur asisten dan pembuatan diagram belum dapat digunakan. Hubungi admin untuk mengatur model di Admin > Koneksi AI.',
        action: null,
      });
    }

    const raw = await llm.call([{ role: 'user', content: buildAssistantPrompt({ turns, sop, diagramSummary, orgType, sources: sourcesBlock(sources) }) }]);
    if (req.signal.aborted) return NextResponse.json({ error: 'Dihentikan oleh pengguna.' }, { status: 499 });
    const parsed = parseAssistantReply(raw);
    if (!parsed) {
      return NextResponse.json(
        { error: 'Model AI sedang tidak tersedia atau jawabannya kosong. Coba lagi sebentar lagi.' },
        { status: 502 }
      );
    }
    // A change request only makes sense when there is a diagram to change.
    const action = parsed.action?.kind === 'refine' && !diagramSummary ? null : parsed.action;
    // Citations must point to sources that were really provided; unknown markers are removed.
    const { reply, cited } = verifyCitations(parsed.reply, sources);
    if (sources.length) {
      log.log('sumber', cited.length ? `jawaban mengutip ${cited.map((s) => s.id).join(', ')} (terverifikasi)` : 'jawaban tidak mengutip sumber', cited.length ? 'ok' : 'warn');
    }
    log.log('asisten', action ? `jawaban + usulan aksi "${action.kind}" (menunggu konfirmasi pengguna)` : 'jawaban tanpa aksi', 'ok');
    return NextResponse.json({
      engine: llm.usedModel(),
      reply,
      action,
      sources: cited.map((s) => ({ id: s.id, title: s.title, locator: s.locator, excerpt: s.text.slice(0, 500) })),
      log: log.events,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Gagal memproses pesan.' }, { status: 500 });
  }
}
