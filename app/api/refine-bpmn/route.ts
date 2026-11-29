import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { parseLlmProcessJsonDetailed } from '@/lib/ai/llmOutput';
import { refineWithAnswer, refineWithInstruction } from '@/lib/ai/refine';
import { prepareProcess } from '@/lib/bpmn/executable';
import { createFlowlessLlm } from '@/lib/server/llm';
import { analyzeProcess } from '@/lib/validation/quality';
import { PipelineLog, logApprovals, logLint, logPreparation, logQuality } from '@/lib/ai/pipelineLog';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import { lintBpmnXml } from '@/lib/bpmn/lint';
import { respond } from '@/lib/server/ndjson';
import { protectSopText } from '@/lib/server/sopPrivacy';

export const maxDuration = 300;

const MAX_ANSWER = 500;
/** Change instructions may list several quality findings with their standard. */
const MAX_INSTRUCTION = 3000;

/**
 * Update the diagram from the user's answer to an AI clarification question (`questionId` + `answer`),
 * or from a change the user confirmed in the chat (`instruction`). Returns the updated process and SOP.
 */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const { processData, narrative, questionId, answer, instruction, model, stream, sourceText } = await req.json();
    const isInstruction = typeof instruction === 'string';
    const text = isInstruction ? instruction : answer;
    if (typeof text !== 'string' || !text.trim()) {
      return NextResponse.json({ error: isInstruction ? 'Perintah perubahan kosong.' : 'Jawaban tidak boleh kosong.' }, { status: 400 });
    }
    const max = isInstruction ? MAX_INSTRUCTION : MAX_ANSWER;
    if (text.length > max) {
      return NextResponse.json({ error: `${isInstruction ? 'Perintah perubahan' : 'Jawaban'} maksimal ${max} karakter.` }, { status: 400 });
    }
    const question = isInstruction
      ? null
      : (processData?.clarifications || []).find((c: { id?: string }) => c?.id === questionId);
    if (!isInstruction && (!question || typeof question.question !== 'string')) {
      return NextResponse.json({ error: 'Pertanyaan klarifikasi tidak ditemukan.' }, { status: 400 });
    }
    // Re-validate the client's graph with the same parser used for LLM output.
    const { process, error } = parseLlmProcessJsonDetailed(JSON.stringify({ ...processData, questions: [] }));
    if (!process) return NextResponse.json({ error: `Data proses tidak valid: ${error}` }, { status: 400 });
    process.clarifications = processData.clarifications;

    const log = new PipelineLog();
    return await respond(log, stream === true, async () => {
      log.log('perubahan', isInstruction ? `perintah: ${text.slice(0, 160)}` : `jawaban klarifikasi: ${text.slice(0, 160)}`);
      const llm = await createFlowlessLlm({ signal: req.signal, onEvent: log.onLlmEvent, preferredModel: model, feature: 'Ubah diagram' });
      if (!llm) return { status: 503, body: { error: 'Model AI belum dikonfigurasi oleh admin.' } };

      const sopRaw = typeof narrative === 'string' && narrative.trim() ? narrative : processData.sopNarrative || '';
      const sop = sopRaw ? await protectSopText(sopRaw, req.signal) : '';
      log.log('perubahan', `meminta ${llm.modelId} memperbarui diagram`);
      const result = question
        ? await refineWithAnswer(process, question, text, llm.call, sop)
        : await refineWithInstruction(process, text, llm.call, sop, typeof sourceText === 'string' ? { sourceText: sourceText.slice(0, 1000) } : {});
      if (req.signal.aborted) return { status: 499, body: { error: 'Dihentikan oleh pengguna.' } };
      if (!result.process) return { status: 502, body: { error: result.error } };
      const sr = result.selfRepair;
      if (sr && sr.scoreBefore !== null) {
        log.log('perbaikan', `skor bpmn.id ${sr.scoreBefore} → ${sr.scoreAfter} · temuan untuk AI ${sr.issuesBefore} → ${sr.issuesAfter}`, sr.issuesAfter ? 'warn' : 'ok');
      }

      const updated = prepareProcess(result.process);
      logPreparation(log, result.process, updated);
      const quality = analyzeProcess(updated);
      logQuality(log, quality);
      logApprovals(log, updated);
      try {
        logLint(log, await lintBpmnXml(generateBpmnXml(updated, { isSwimlane: true })));
      } catch {
        // lint is informational here
      }
      return {
        status: 200,
        body: { success: true, engine: llm.usedModel(), processData: updated, narrative: result.narrative, selfRepair: result.selfRepair, quality },
      };
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Gagal menerapkan jawaban.' }, { status: 500 });
  }
}
