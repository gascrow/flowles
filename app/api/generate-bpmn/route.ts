import { NextRequest, NextResponse } from 'next/server';
import { parseDynamicSopNarrative } from '@/lib/ai/dynamicParser';
import { SOPProcessExtraction } from '@/lib/types/process';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { narrative, apiKey } = body;

    if (!narrative || typeof narrative !== 'string') {
      return NextResponse.json(
        { error: 'Naskah narasi SOP tidak boleh kosong.' },
        { status: 400 }
      );
    }

    const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY;

    // 1. If Gemini API Key is available, invoke Google Gemini LLM
    if (effectiveApiKey) {
      try {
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

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${effectiveApiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.2,
              },
            }),
          }
        );

        if (geminiRes.ok) {
          const geminiData = await geminiRes.json();
          const rawOutput = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawOutput) {
            const parsed = JSON.parse(rawOutput) as SOPProcessExtraction;
            parsed.sopNarrative = narrative;
            return NextResponse.json({
              success: true,
              engine: 'Google Gemini 1.5 Flash (Cloud LLM)',
              processData: parsed,
            });
          }
        }
      } catch (geminiErr) {
        console.warn('Gemini API call failed, falling back to Dynamic NLU engine:', geminiErr);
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
