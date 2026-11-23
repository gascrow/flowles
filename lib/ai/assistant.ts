import type { SOPProcessExtraction } from '../types/process';

/**
 * Chat assistant: talks with the user about their SOP and diagram, and only *proposes* actions.
 * Building or changing a diagram always waits for the user's confirmation in the chat.
 *
 * - "generate": the conversation (or a pasted SOP) is complete enough to build a diagram; `sop` is the
 *   SOP text to build from (the pasted text, or steps compiled from the conversation).
 * - "refine": the user asks to change the current diagram; `instruction` says what to change.
 * - "none": just an answer or a follow-up question.
 */
export type AssistantAction = { kind: 'generate'; sop: string } | { kind: 'refine'; instruction: string };

export interface AssistantReply {
  reply: string;
  action: AssistantAction | null;
}

export interface AssistantTurn {
  sender: 'user' | 'assistant';
  content: string;
}

export const ASSISTANT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    action: { type: 'string', enum: ['none', 'generate', 'refine'] },
    sop: { type: 'string' },
    instruction: { type: 'string' },
  },
  required: ['reply', 'action'],
} as const;

/** Limits that keep the prompt small (and the quota low). */
export const MAX_TURNS = 12;
export const MAX_TURN_CHARS = 4000;
export const MAX_SOP_CHARS = 12000;
export const MAX_SUMMARY_CHARS = 6000;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

/**
 * A pasted or uploaded SOP: several numbered/bulleted steps, a PermenPAN table, or a long text with
 * many sentences. Such a message gets the "build diagram?" confirmation right away, without asking
 * the model (saves a request).
 */
export function looksLikeSop(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
  const stepLines = lines.filter((l) => /^(\d+[.)]|[a-z][.)]|[-*•])\s+\S/i.test(l)).length;
  const tableRows = lines.filter((l) => (l.match(/\|/g) || []).length >= 2).length;
  const words = t.split(/\s+/).length;
  const sentences = (t.match(/[.!?](\s|$)/g) || []).length;
  return stepLines >= 3 || tableRows >= 3 || (words >= 60 && sentences >= 4 && lines.length >= 3);
}

/** Count of steps for the confirmation text ("6 langkah"). */
export function countSteps(text: string): number {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const steps = lines.filter((l) => /^(\d+[.)]|[a-z][.)]|[-*•])\s+\S/i.test(l) || (l.match(/\|/g) || []).length >= 2).length;
  return steps || (text.match(/[.!?](\s|$)/g) || []).length;
}

/** Short text description of the current diagram for the assistant's context. */
export function summarizeProcess(process: SOPProcessExtraction | null | undefined): string {
  if (!process || !Array.isArray(process.elements) || process.elements.length === 0) return '';
  const actors = Array.from(new Set(process.elements.map((e) => e.actor).filter((a): a is string => !!a)));
  const lines = process.elements
    .filter((e) => e.type !== 'startEvent' && e.type !== 'endEvent')
    .slice(0, 60)
    .map((e) => `- ${e.type}: ${e.name}${e.actor ? ` (${e.actor})` : ''}${e.slaDuration ? ` [batas ${e.slaDuration}]` : ''}`);
  const open = (process.clarifications || []).filter((q) => !q.answer).map((q) => `- ${q.question}`);
  const parts = [
    `Nama proses: ${process.processName || '-'}`,
    `Pelaksana (lane): ${actors.join(', ') || '-'}`,
    `Elemen (${process.elements.length} total, ${process.flows?.length ?? 0} alur):`,
    ...lines,
  ];
  if (open.length) parts.push('Pertanyaan klarifikasi yang belum dijawab:', ...open);
  return clip(parts.join('\n'), MAX_SUMMARY_CHARS);
}

export function buildAssistantPrompt(input: {
  turns: AssistantTurn[];
  sop?: string;
  diagramSummary?: string;
  orgType?: 'pemerintah' | 'perusahaan' | null;
  /** Numbered sections of the user's reference documents ([R1] ...), when references are chosen. */
  sources?: string;
}): string {
  const org =
    input.orgType === 'perusahaan'
      ? 'Pengguna bekerja di perusahaan (gunakan peran/divisi).'
      : input.orgType === 'pemerintah'
        ? 'Pengguna bekerja di instansi pemerintah (gunakan nama jabatan resmi, gaya SOP PermenPAN-RB).'
        : '';
  const turns = input.turns
    .slice(-MAX_TURNS)
    .map((t) => `${t.sender === 'user' ? 'PENGGUNA' : 'ASISTEN'}: ${clip(t.content, MAX_TURN_CHARS)}`)
    .join('\n\n');
  const sop = input.sop?.trim() ? `\nNASKAH SOP DI PANEL DOKUMEN\n"""\n${clip(input.sop.trim(), MAX_SOP_CHARS)}\n"""\n` : '\nNASKAH SOP: (belum ada)\n';
  const sources = input.sources?.trim()
    ? `\nSUMBER REFERENSI PENGGUNA (kutipan dokumen; sebut dengan penandanya)\n${input.sources}\n`
    : '';
  const diagram = input.diagramSummary?.trim() ? `\nDIAGRAM BPMN SAAT INI\n${input.diagramSummary}\n` : '\nDIAGRAM: (belum ada)\n';

  return `Anda adalah asisten Flowles: membantu pengguna non-teknis menyusun SOP dan diagram BPMN 2.0 yang
siap dijalankan di AlurKerja / Camunda 7. Jawab dalam Bahasa Indonesia yang singkat dan jelas (maks. 120 kata). ${org}

TUGAS
- Jawab pertanyaan tentang SOP, diagram saat ini, BPMN (gateway, lane, timer/SLA, task), dan cara memakai Flowles,
  dengan merujuk naskah SOP dan diagram di bawah bila relevan. Jangan mengarang isi SOP yang tidak ada.
- Pertanyaan di luar topik proses bisnis/SOP/BPMN: tolak dengan sopan dan arahkan kembali.
- Bila pengguna menceritakan proses yang ingin dibuat diagramnya: tanyakan hal yang kurang (maks. 2 pertanyaan),
  misalnya siapa pelaksana tiap langkah, keputusan dan jalur penolakan, atau batas waktu.
- action "generate" HANYA bila sudah jelas: pelaksana, urutan langkah, dan keputusan utamanya. Isi "sop" dengan naskah
  SOP berbahasa Indonesia berupa langkah bernomor (satu kalimat per langkah, sebut pelaksana dan batas waktu bila ada),
  disusun HANYA dari informasi percakapan. "reply" menjelaskan singkat bahwa diagram siap dibuat setelah dikonfirmasi.
- action "refine" bila pengguna meminta perubahan pada diagram yang SUDAH ADA (menambah/menghapus/mengubah langkah,
  pelaksana, keputusan, batas waktu). Isi "instruction" dengan perintah perubahan yang jelas dan lengkap.
- Selain itu action "none". Jangan pernah mengatakan diagram sudah dibuat atau diubah: pengguna yang mengonfirmasi.
- Bila ada SUMBER REFERENSI: gunakan untuk menjawab dan tandai setiap fakta dari sumber dengan penandanya, misalnya [R1].
  Hanya pakai penanda yang ada. Bila sumber tidak memuat jawabannya, katakan "tidak ditemukan di referensi" lalu jawab umum.

Kembalikan HANYA JSON: {"reply": "...", "action": "none|generate|refine", "sop": "...", "instruction": "..."}
${sop}${diagram}${sources}
PERCAKAPAN
${turns}`;
}

/** Parse the model answer; anything unusable becomes a plain reply without action. */
export function parseAssistantReply(raw: unknown): AssistantReply | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    // Not JSON: show the text itself as the answer, never as an action.
    return { reply: clip(text, 2000), action: null };
  }
  const reply = typeof data?.reply === 'string' ? data.reply.trim() : '';
  let action: AssistantAction | null = null;
  if (data?.action === 'generate' && typeof data.sop === 'string' && data.sop.trim().length >= 20) {
    action = { kind: 'generate', sop: clip(data.sop.trim(), MAX_SOP_CHARS) };
  } else if (data?.action === 'refine' && typeof data.instruction === 'string' && data.instruction.trim().length >= 5) {
    action = { kind: 'refine', instruction: clip(data.instruction.trim(), 500) };
  }
  if (!reply && !action) return null;
  return {
    reply: reply || (action?.kind === 'generate' ? 'Naskah SOP sudah lengkap. Buat diagramnya?' : 'Terapkan perubahan ini ke diagram?'),
    action,
  };
}
