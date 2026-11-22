import type { ClarificationQuestion, SOPProcessExtraction } from '../types/process';
import { parseLlmProcessJsonDetailed } from './llmOutput';
import { buildRefinePrompt } from './prompt';
import { LlmCall, repairProcess, SelfRepairResult, stripForPrompt } from './repair';

export interface RefineResult {
  process: SOPProcessExtraction | null;
  /** The SOP text with the answered clarification appended. */
  narrative: string;
  error?: string;
  selfRepair?: Pick<SelfRepairResult, 'issuesBefore' | 'issuesAfter' | 'scoreBefore' | 'scoreAfter'>;
}

/** The line added to the SOP for an answered question; new elements quote it as their source. */
export function clarificationLine(question: string, answer: string): string {
  return `Klarifikasi: ${question.trim()} Jawaban: ${answer.trim()}`;
}

/**
 * Apply the process owner's answer to a clarification question: the answer is added to the SOP,
 * the LLM updates the diagram, and one self-repair round cleans up anything the change broke.
 */
export async function refineWithAnswer(
  process: SOPProcessExtraction,
  question: ClarificationQuestion,
  answer: string,
  llm: LlmCall,
  narrative = process.sopNarrative || ''
): Promise<RefineResult> {
  const line = clarificationLine(question.question, answer);
  const updatedNarrative = `${narrative.trimEnd()}\n${line}`;

  const raw = await llm([
    {
      role: 'user',
      content: buildRefinePrompt(updatedNarrative, JSON.stringify(stripForPrompt(process)), question.question, answer, line),
    },
  ]);
  if (raw === null) return { process: null, narrative, error: 'Model AI tidak dapat dihubungi.' };
  const parsed = parseLlmProcessJsonDetailed(raw);
  if (!parsed.process) return { process: null, narrative, error: `Jawaban AI tidak dapat dipakai: ${parsed.error}` };

  const repaired = await repairProcess({ ...parsed.process, sopNarrative: updatedNarrative }, llm, {
    maxRepairs: 1,
    narrative: updatedNarrative,
  });
  const result = repaired.process!;

  // Mark this question answered, keep the other open ones, add genuinely new questions.
  const previous = (process.clarifications || []).map((c) => (c.id === question.id ? { ...c, answer: answer.trim() } : c));
  const known = new Set(previous.map((c) => c.question.toLowerCase()));
  const fresh = (parsed.process.clarifications || [])
    .filter((c) => !known.has(c.question.toLowerCase()))
    .map((c, i) => ({ ...c, id: `Q${previous.length + i + 1}` }));

  return {
    process: { ...result, sopNarrative: updatedNarrative, clarifications: [...previous, ...fresh] },
    narrative: updatedNarrative,
    selfRepair: {
      issuesBefore: repaired.issuesBefore,
      issuesAfter: repaired.issuesAfter,
      scoreBefore: repaired.scoreBefore,
      scoreAfter: repaired.scoreAfter,
    },
  };
}
