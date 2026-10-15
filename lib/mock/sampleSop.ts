import { SOPProcessExtraction } from '../types/process';
import { parseDynamicSopNarrative } from '../ai/dynamicParser';

export interface SampleSOP {
  id: string;
  title: string;
  shortDesc: string;
  narrative: string;
  expectedExtraction?: SOPProcessExtraction;
}

export const SAMPLE_SOPS: SampleSOP[] = [];

/**
 * Parses arbitrary narrative text 100% dynamically via API or local dynamic parser.
 * NO HARDCODED KEYWORD MAPPINGS!
 */
export async function parseSopNarrativeToProcess(
  text: string,
  apiKey?: string
): Promise<{ processData: SOPProcessExtraction; engine: string }> {
  try {
    // Attempt to invoke Next.js API route
    if (typeof window !== 'undefined') {
      const res = await fetch('/api/generate-bpmn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ narrative: text, apiKey }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.processData) {
          return {
            processData: json.processData,
            engine: json.engine || 'Dynamic AI Engine',
          };
        }
      }
    }
  } catch (e) {
    console.warn('API route call fallback to client dynamic parser:', e);
  }

  // Pure dynamic client parser (no hardcoded templates)
  const processData = parseDynamicSopNarrative(text);
  return {
    processData,
    engine: 'SOP2Flow Dynamic NLU Engine',
  };
}
