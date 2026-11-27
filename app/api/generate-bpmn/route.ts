import { NextRequest, NextResponse } from 'next/server';
import { parseDynamicSopNarrative } from '@/lib/ai/dynamicParser';
import { extractWithSelfRepair } from '@/lib/ai/repair';
import { prepareProcess } from '@/lib/bpmn/executable';
import { createFlowlessLlm } from '@/lib/server/llm';
import { analyzeProcess } from '@/lib/validation/quality';
import { findReferenceSop } from '@/lib/discover/library';
import { requireUser } from '@/lib/auth/session';
import { PipelineLog, logApprovals, logLint, logPreparation, logQuality, logRepairRounds } from '@/lib/ai/pipelineLog';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import { lintBpmnXml } from '@/lib/bpmn/lint';
import type { SOPProcessExtraction } from '@/lib/types/process';
import { loadReferenceDocs } from '@/lib/server/references';
import { retrieveSources, sourcesBlock } from '@/lib/references/retrieve';
import { RouteResult, respond } from '@/lib/server/ndjson';
import { protectSopText, SopPrivacyError } from '@/lib/server/sopPrivacy';

/** Normalize + executable enrichment, quality check and bpmnlint on the swimlane XML, all logged. */
async function finish(raw: SOPProcessExtraction, narrative: string, log: PipelineLog) {
  const processData = prepareProcess({ ...raw, sopNarrative: narrative });
  logPreparation(log, raw, processData);
  const quality = analyzeProcess(processData);
  logQuality(log, quality);
  logApprovals(log, processData);
  try {
    logLint(log, await lintBpmnXml(generateBpmnXml(processData, { isSwimlane: true })));
  } catch (err) {
    log.log('bpmnlint', `pemeriksaan gagal: ${err instanceof Error ? err.message : String(err)}`, 'warn');
  }
  return { processData, quality };
}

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
  const inputNarrative = body?.narrative;
  if (typeof inputNarrative !== 'string' || !inputNarrative.trim()) {
    return NextResponse.json({ error: 'Naskah narasi SOP tidak boleh kosong.' }, { status: 400 });
  }
  const orgType = body.orgType === 'pemerintah' || body.orgType === 'perusahaan' ? body.orgType : undefined;
  // Optional reference SOP from the Discover library (only known ids, never free text from the client).
  const ref = findReferenceSop(body.referenceId);
  const reference = ref ? { title: ref.title, text: ref.text } : undefined;
  const log = new PipelineLog();

  const run = async (): Promise<RouteResult> => {
    let narrative: string;
    let docs: Awaited<ReturnType<typeof loadReferenceDocs>>;
    try {
      narrative = await protectSopText(inputNarrative, req.signal);
      docs = await loadReferenceDocs(body.referenceIds, auth.token);
    } catch (error) {
      if (error instanceof SopPrivacyError) return { status: error.status, body: { error: error.message } };
      return { status: 500, body: { error: 'Pemeriksaan privasi SOP gagal.' } };
    }
    const sentences = narrative.split(/[.!?\n]+/).filter((x: string) => x.trim().split(/\s+/).length >= 3).length;
    log.log('input', `naskah SOP ${narrative.trim().split(/\s+/).length} kata, ±${sentences} kalimat${ref ? ` · referensi gaya: ${ref.title}` : ''}`);
    // The user's reference documents: sections relevant to this SOP guide job titles and deadlines.
    const sources = docs.length ? retrieveSources(narrative, docs, 4) : [];
    if (docs.length) {
      log.log(
        'referensi',
        sources.length
          ? `${sources.length} bagian relevan dipakai: ${sources.map((s) => `${s.title} (${s.locator})`).join('; ')}`
          : `tidak ada bagian yang cocok di ${docs.length} dokumen referensi`,
        sources.length ? 'ok' : 'warn'
      );
    }
    const llm = await createFlowlessLlm({ signal: req.signal, onEvent: log.onLlmEvent, preferredModel: body.model });
    if (llm) {
      log.log('ekstraksi', `meminta ${llm.modelId} mengekstrak proses (keluaran dibatasi JSON Schema)`);
      const result = await extractWithSelfRepair(narrative, llm.call, {
        maxRepairs: 2,
        orgType,
        reference,
        sources: sourcesBlock(sources),
        onRound: (round) => logRepairRounds(log, [round]),
        onRepairStart: (round, findings) => log.log('perbaikan', `meminta AI memperbaiki ${findings} temuan (putaran ${round})`),
      });
      if (req.signal.aborted) return { status: 499, body: { error: 'Dihentikan oleh pengguna.' } };
      if (result.process) {
        const { processData, quality } = await finish(result.process, narrative, log);
        return {
          status: 200,
          body: {
            success: true,
            engine: llm.usedModel(),
            processData,
            selfRepair: {
              rounds: result.rounds,
              issuesBefore: result.issuesBefore,
              issuesAfter: result.issuesAfter,
              scoreBefore: result.scoreBefore,
              scoreAfter: result.scoreAfter,
            },
            quality,
            reference: ref ? { id: ref.id, title: ref.title } : undefined,
          },
        };
      }
      console.warn('LLM output was not a valid process graph after repair, falling back to local parser.');
      log.log('ekstraksi', 'AI tidak menghasilkan proses yang valid; memakai parser lokal', 'warn');
    } else {
      log.log('ekstraksi', 'model AI belum dikonfigurasi; memakai parser lokal (tanpa AI)', 'warn');
    }

    const parsed = parseDynamicSopNarrative(narrative);
    log.log('ekstraksi', `parser lokal: ${parsed.elements.length} elemen, ${parsed.flows.length} alur`, 'ok');
    const { processData, quality } = await finish(parsed, narrative, log);
    return { status: 200, body: { success: true, engine: 'Parser lokal (tanpa AI)', processData, quality } };
  };

  try {
    return await respond(log, body.stream === true, run);
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan saat memproses SOP.' }, { status: 500 });
  }
}
