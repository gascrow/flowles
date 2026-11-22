import { NextRequest, NextResponse } from 'next/server';
import { parseDynamicSopNarrative } from '@/lib/ai/dynamicParser';
import { parseLlmProcessJson } from '@/lib/ai/llmOutput';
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
    const prompt = `Anda adalah Process Automation Architect & BPMN 2.0 Expert.
Analisis narasi SOP berikut dan ekstrak menjadi representasi JSON BPMN 2.0 yang valid sesuai skema.
PENTING: Hanya kembalikan output dalam format JSON murni tanpa markdown triple backticks.

Skema JSON yang harus dihasilkan:
{
  "processName": "string",
  "elements": [
    {
      "id": "string (misal: StartEvent_1, Task_1, Gateway_1, EndEvent_1)",
      "type": "startEvent" | "userTask" | "serviceTask" | "exclusiveGateway" | "endEvent",
      "name": "string (nama ringkas aktivitas)",
      "actor": "string (pelaksana proses, misal: Karyawan, Manajer, Keuangan)",
      "description": "string (deskripsi detail)"
    }
  ],
  "flows": [
    {
      "id": "string (misal: Flow_1)",
      "sourceRef": "string",
      "targetRef": "string",
      "condition": "string opsional (misal: Disetujui / Ditolak)"
    }
  ]
}

Narasi SOP:
"""
${narrative}
"""`;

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
              processData: parsed,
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

    const dynamicResult = parseDynamicSopNarrative(narrative);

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
