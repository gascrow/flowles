/**
 * Frozen baseline: the extraction prompt Flowles used before the improvements (commit 83b44f9,
 * app/api/generate-bpmn/route.ts). Used only by the benchmark for the before/after comparison.
 */
export function buildExtractionPromptV1(narrative: string): string {
  return `Anda adalah Process Automation Architect & BPMN 2.0 Expert.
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
}
