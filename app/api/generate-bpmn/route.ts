import { NextRequest, NextResponse } from 'next/server';
import { parseDynamicSopNarrative } from '@/lib/ai/dynamicParser';
import { SOPProcessExtraction } from '@/lib/types/process';
import { readFlowlessConfig } from '@/lib/server/flowlessConfig';

// Pre-LLM PII sanitization (PRD Module 3).  Runs locally before the narrative
// leaves this route towards any external LLM, so personal data never reaches
// the model.  Mirrors backend/flowles/services/pii_sanitizer.py.
const ID_NIK = /\b\d{16}\b/g;
const ID_NIP = /\b\d{8}\s?\d{6}\s?\d\s?\d{3}\b/g;
const ID_PHONE = /(?:\+62|62|0)8\d{8,11}/g;
const ID_TITLE =
  /\b(Bpk\.?|Ibu|Sdr\.?|Sdri\.?|Dr\.?|Ir\.?|H\.?|S\.Kom|M\.M\.)\s+[A-Z][a-zA-Z\. ]+/gi;

function sanitizePii(text: string): string {
  let out = text
    .replace(ID_NIK, '[NIK]')
    .replace(ID_NIP, '[NIP]')
    .replace(ID_PHONE, '[PHONE]');
  // Collapse titled persons to their functional role (lane) when resolvable.
  out = out.replace(ID_TITLE, (match, offset) => {
    const after = out.slice(offset + match.length, offset + match.length + 60);
    const role = /selaku\s+([A-Z][a-zA-Z ]{2,40})/i.exec(after)?.[1] || 'Pejabat';
    return role.trim();
  });
  return out;
}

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

    // Strip PII before the narrative reaches any external LLM (TEST-PDP-01).
    const sanitizedNarrative = sanitizePii(narrative);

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

Narasi SOP (PII already disamarkan secara lokal):
"""
${sanitizedNarrative}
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
