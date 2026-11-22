import { NextRequest, NextResponse } from 'next/server';
import { parseDynamicSopNarrative } from '@/lib/ai/dynamicParser';
import { parseLlmProcessJson } from '@/lib/ai/llmOutput';
import { buildExtractionPrompt } from '@/lib/ai/prompt';
import { prepareProcess } from '@/lib/bpmn/executable';
import { readFlowlessConfig } from '@/lib/server/flowlessConfig';
import { requireUser } from '@/lib/auth/session';

const LLM_TIMEOUT_MS = 45000;

export async function POST(req: NextRequest) {
  // Uses the admin's stored LLM token, so only approved users may call it.
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();
    const { narrative } = body;

    if (!narrative || typeof narrative !== 'string') {
      return NextResponse.json(
        { error: 'Naskah narasi SOP tidak boleh kosong.' },
        { status: 400 }
      );
    }

    const { baseUrl, apiToken: token, modelId } = await readFlowlessConfig();
    const prompt = buildExtractionPrompt(narrative);

    if (baseUrl && token && modelId) {
      try {
        const upstream = await fetch(
          `${baseUrl.replace(/\/$/, '')}/openai/chat/completions`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: modelId,
              stream: false,
              temperature: 0.2,
              messages: [{ role: 'user', content: prompt }],
            }),
            signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
          }
        );
        if (upstream.ok) {
          const upstreamData = await upstream.json();
          const parsed = parseLlmProcessJson(upstreamData.choices?.[0]?.message?.content);
          if (parsed) {
            parsed.sopNarrative = narrative;
            return NextResponse.json({
              success: true,
              engine: modelId,
              processData: prepareProcess(parsed),
            });
          }
          console.warn('LLM output was not a valid process graph, falling back to local parser.');
        } else {
          console.warn(`Backend /openai/chat/completions returned ${upstream.status}, falling back.`);
        }
      } catch (upErr: any) {
        console.warn('Backend /openai/chat/completions failed, falling back:', upErr);
      }
    }

    const dynamicResult = prepareProcess(parseDynamicSopNarrative(narrative));

    return NextResponse.json({
      success: true,
      engine: 'SOP2Flow Dynamic NLU Engine (Semantic Parsing)',
      processData: dynamicResult,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Terjadi kesalahan saat memproses SOP' },
      { status: 500 }
    );
  }
}
