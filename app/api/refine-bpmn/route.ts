import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { parseLlmProcessJsonDetailed } from '@/lib/ai/llmOutput';
import { refineWithAnswer } from '@/lib/ai/refine';
import { prepareProcess } from '@/lib/bpmn/executable';
import { createFlowlessLlm } from '@/lib/server/llm';
import { analyzeProcess } from '@/lib/validation/quality';

export const maxDuration = 300;

const MAX_ANSWER = 500;

/** Apply the user's answer to an AI clarification question and return the updated process and SOP. */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const { processData, narrative, questionId, answer } = await req.json();
    if (typeof answer !== 'string' || !answer.trim()) {
      return NextResponse.json({ error: 'Jawaban tidak boleh kosong.' }, { status: 400 });
    }
    if (answer.length > MAX_ANSWER) {
      return NextResponse.json({ error: `Jawaban maksimal ${MAX_ANSWER} karakter.` }, { status: 400 });
    }
    const question = (processData?.clarifications || []).find((c: { id?: string }) => c?.id === questionId);
    if (!question || typeof question.question !== 'string') {
      return NextResponse.json({ error: 'Pertanyaan klarifikasi tidak ditemukan.' }, { status: 400 });
    }
    // Re-validate the client's graph with the same parser used for LLM output.
    const { process, error } = parseLlmProcessJsonDetailed(JSON.stringify({ ...processData, questions: [] }));
    if (!process) return NextResponse.json({ error: `Data proses tidak valid: ${error}` }, { status: 400 });
    process.clarifications = processData.clarifications;

    const llm = await createFlowlessLlm();
    if (!llm) return NextResponse.json({ error: 'Model AI belum dikonfigurasi oleh admin.' }, { status: 503 });

    const sop = typeof narrative === 'string' && narrative.trim() ? narrative : processData.sopNarrative || '';
    const result = await refineWithAnswer(process, question, answer, llm.call, sop);
    if (!result.process) return NextResponse.json({ error: result.error }, { status: 502 });

    const updated = prepareProcess(result.process);
    return NextResponse.json({
      success: true,
      engine: llm.usedModel(),
      processData: updated,
      narrative: result.narrative,
      selfRepair: result.selfRepair,
      quality: analyzeProcess(updated),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Gagal menerapkan jawaban.' }, { status: 500 });
  }
}
