import { NextRequest, NextResponse } from 'next/server';
import { parseDynamicSopNarrative } from '@/lib/ai/dynamicParser';
import { SOPProcessExtraction } from '@/lib/types/process';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { narrative } = body;

    if (!narrative || typeof narrative !== 'string') {
      return NextResponse.json(
        { error: 'Naskah narasi SOP tidak boleh kosong.' },
        { status: 400 }
      );
    }

    const baseUrl = process.env.FLOWLESS_BASE_URL;

    const token = process.env.FLOWLESS_API_TOKEN;
    const modelId = process.env.FLOWLESS_MODEL_ID;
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
            signal: AbortSignal.timeout(15000),
          }
        );
        if (upstream.ok) {
          const upstreamData = await upstream.json();
          const rawOutput = upstreamData.choices?.[0]?.message?.content;
          if (typeof rawOutput === 'string') {
            const parsed = JSON.parse(rawOutput) as SOPProcessExtraction;
            parsed.sopNarrative = narrative;
            return NextResponse.json({
              success: true,
              engine: modelId,
              processData: parsed,
            });
          }
        }
      } catch (upErr: any) {
        console.warn('Backend /openai/chat/completions failed, falling back:', upErr);
      }
    }

    // 2. Dynamic Semantic NLU Pipeline (100% Dynamic, No Hardcoding)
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
