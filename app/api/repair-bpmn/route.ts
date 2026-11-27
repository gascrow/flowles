import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { repairProcess } from '@/lib/ai/repair';
import { parseLlmProcessJsonDetailed } from '@/lib/ai/llmOutput';
import { prepareProcess } from '@/lib/bpmn/executable';
import { createFlowlessLlm } from '@/lib/server/llm';
import { analyzeProcess } from '@/lib/validation/quality';
import { protectSopText } from '@/lib/server/sopPrivacy';

export const maxDuration = 300;

/** Run the AI self-repair loop on an existing process (e.g. after manual edits on the canvas). */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const { processData, narrative, model } = await req.json();
    // Re-validate the client's graph with the same parser used for LLM output.
    const { process, error } = parseLlmProcessJsonDetailed(JSON.stringify(processData ?? null));
    if (!process) {
      return NextResponse.json({ error: `Data proses tidak valid: ${error}` }, { status: 400 });
    }

    const llm = await createFlowlessLlm({ feature: 'Perbaiki kualitas', signal: req.signal, preferredModel: model });
    if (!llm) {
      return NextResponse.json({ error: 'Model AI belum dikonfigurasi oleh admin.' }, { status: 503 });
    }

    const sopRaw = typeof narrative === 'string' && narrative.trim() ? narrative : processData?.sopNarrative;
    const sop = sopRaw ? await protectSopText(sopRaw, req.signal) : sopRaw;
    const result = await repairProcess(process, llm.call, { maxRepairs: 2, narrative: sop });
    const repaired = prepareProcess({ ...result.process!, sopNarrative: sop });
    return NextResponse.json({
      success: true,
      engine: llm.usedModel(),
      processData: repaired,
      selfRepair: {
        rounds: result.rounds,
        issuesBefore: result.issuesBefore,
        issuesAfter: result.issuesAfter,
        scoreBefore: result.scoreBefore,
        scoreAfter: result.scoreAfter,
      },
      quality: analyzeProcess(repaired),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Perbaikan gagal.' }, { status: 500 });
  }
}
