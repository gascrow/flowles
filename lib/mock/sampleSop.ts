import type { PipelineEvent } from '../ai/pipelineLog';
import { readPipeline } from '../api/ndjson';
import { SOPProcessExtraction } from '../types/process';
import { parseDynamicSopNarrative } from '../ai/dynamicParser';

/**
 * Parses arbitrary narrative text 100% dynamically via API or local dynamic parser.
 * NO HARDCODED KEYWORD MAPPINGS!
 */
export interface GenerationQualityInfo {
  /** Self-repair loop stats when the LLM was used. */
  selfRepair?: {
    rounds: Array<{ round: number; kind: string; accepted: boolean; parseError?: string; issues: unknown[] }>;
    issuesBefore: number | null;
    issuesAfter: number | null;
    scoreBefore: number | null;
    scoreAfter: number | null;
  };
  quality?: { score: number; errors: number; warnings: number; infos: number; coverage?: { steps: number; covered: number; percent: number } };
  /** Open clarification questions from the AI. */
  questions?: number;
  /** Reference SOP the AI followed, if any. */
  reference?: { id: string; title: string };
}

export async function parseSopNarrativeToProcess(
  text: string,
  orgType?: 'pemerintah' | 'perusahaan' | null,
  referenceId?: string | null,
  options: { signal?: AbortSignal; referenceIds?: string[]; model?: string; onLog?: (event: PipelineEvent) => void } = {}
): Promise<{ processData: SOPProcessExtraction; engine: string; log?: PipelineEvent[] } & GenerationQualityInfo> {
  try {
    // Attempt to invoke Next.js API route
    if (typeof window !== 'undefined') {
      const res = await fetch('/api/generate-bpmn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          narrative: text,
          orgType: orgType || undefined,
          referenceId: referenceId || undefined,
          referenceIds: options.referenceIds?.length ? options.referenceIds : undefined,
          model: options.model || undefined,
          // Stream the process log so each step shows up while it runs.
          stream: true,
        }),
        signal: options.signal,
      });

      const { ok, body: json } = await readPipeline(res, options.onLog);
      if (ok) {
        if (json.processData) {
          return {
            processData: json.processData,
            engine: json.engine || 'Dynamic AI Engine',
            selfRepair: json.selfRepair,
            quality: json.quality,
            reference: json.reference,
            log: Array.isArray(json.log) ? json.log : undefined,
          };
        }
      }
    }
  } catch (e) {
    // Stopped by the user: do not fall back to the local parser.
    if (options.signal?.aborted || (e as Error)?.name === 'AbortError') throw e;
    console.warn('API route call fallback to client dynamic parser:', e);
  }
  if (options.signal?.aborted) throw new DOMException('Dihentikan oleh pengguna.', 'AbortError');

  // Pure dynamic client parser (no hardcoded templates)
  const processData = parseDynamicSopNarrative(text);
  return {
    processData,
    engine: 'Parser lokal (tanpa AI)',
  };
}

/** One line for the chat: what the quality check and the AI self-repair did. */
export function describeQuality(info: GenerationQualityInfo): string {
  const parts: string[] = [];
  const sr = info.selfRepair;
  if (sr && sr.issuesBefore !== null && sr.issuesAfter !== null) {
    const repairs = sr.rounds.filter((r) => r.kind === 'repair').length;
    if (sr.issuesBefore === 0) {
      parts.push('AI memeriksa hasilnya dengan aturan bpmn.id: tidak ada masalah yang perlu diperbaiki.');
    } else {
      parts.push(
        `AI memeriksa hasilnya dengan aturan bpmn.id, menemukan ${sr.issuesBefore} masalah, dan memperbaikinya dalam ${repairs} putaran` +
          (sr.issuesAfter > 0 ? ` (tersisa ${sr.issuesAfter}).` : ' (tersisa 0).')
      );
    }
  }
  if (info.quality) {
    parts.push(
      `Skor kualitas: ${info.quality.score}/100 (${info.quality.errors} galat, ${info.quality.warnings} peringatan, ${info.quality.infos} saran).`
    );
    if (info.quality.coverage) {
      parts.push(`Cakupan SOP: ${info.quality.coverage.covered}/${info.quality.coverage.steps} kalimat tergambar (${info.quality.coverage.percent}%).`);
    }
  }
  if (info.questions) {
    parts.push(`AI punya ${info.questions} pertanyaan tentang hal yang tidak dijelaskan SOP (lihat di bawah).`);
  }
  return parts.join(' ');
}
