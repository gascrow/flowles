import { NextRequest, NextResponse } from 'next/server';
import { parseDynamicSopNarrative } from '@/lib/ai/dynamicParser';
import { extractWithSelfRepair } from '@/lib/ai/repair';
import { prepareProcess } from '@/lib/bpmn/executable';
import { createFlowlessLlm } from '@/lib/server/llm';
import { analyzeProcess } from '@/lib/validation/quality';
import { requireUser } from '@/lib/auth/session';

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  // Uses the admin's stored LLM token, so only approved users may call it.
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();
    const { narrative } = body;
    const orgType = body.orgType === 'pemerintah' || body.orgType === 'perusahaan' ? body.orgType : undefined;

    if (!narrative || typeof narrative !== 'string') {
      return NextResponse.json(
        { error: 'Naskah narasi SOP tidak boleh kosong.' },
        { status: 400 }
      );
    }

    const llm = await createFlowlessLlm();
    if (llm) {
      const result = await extractWithSelfRepair(narrative, llm.call, { maxRepairs: 2, orgType });
      if (result.process) {
        const processData = prepareProcess({ ...result.process, sopNarrative: narrative });
        return NextResponse.json({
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
          quality: analyzeProcess(processData),
        });
      }
      console.warn('LLM output was not a valid process graph after repair, falling back to local parser.');
    }

    const dynamicResult = prepareProcess(parseDynamicSopNarrative(narrative));
    const quality = analyzeProcess(dynamicResult);

    return NextResponse.json({
      success: true,
      engine: 'Parser lokal (tanpa AI)',
      processData: dynamicResult,
      quality,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Terjadi kesalahan saat memproses SOP' },
      { status: 500 }
    );
  }
}
