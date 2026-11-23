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

/** The line added to the SOP for a change the user asked for in the chat. */
export function changeLine(instruction: string): string {
  return `Perubahan: ${instruction.trim()}`;
}

/**
 * Apply the process owner's answer to a clarification question: the answer is added to the SOP,
 * the LLM updates the diagram, and one self-repair round cleans up anything the change broke.
 */
export function refineWithAnswer(
  process: SOPProcessExtraction,
  question: ClarificationQuestion,
  answer: string,
  llm: LlmCall,
  narrative = process.sopNarrative || ''
): Promise<RefineResult> {
  return applyRefinement(process, llm, narrative, {
    question: question.question,
    answer,
    line: clarificationLine(question.question, answer),
    answeredId: question.id,
  });
}

/** Apply a change the user asked for in the chat and confirmed ("tambahkan persetujuan manajer..."). */
export function refineWithInstruction(
  process: SOPProcessExtraction,
  instruction: string,
  llm: LlmCall,
  narrative = process.sopNarrative || '',
  /**
   * For a change that is already covered by the SOP text (adding an SOP sentence that is not modeled,
   * removing an AI assumption): no "Perubahan" line is added, and new elements quote `sourceText`.
   */
  options: { sourceText?: string } = {}
): Promise<RefineResult> {
  const keepSop = options.sourceText !== undefined;
  return applyRefinement(process, llm, narrative, {
    question: 'Perubahan apa yang diminta pemilik proses pada diagram?',
    answer: instruction,
    line: keepSop ? options.sourceText || '' : changeLine(instruction),
    keepSop,
  });
}

async function applyRefinement(
  process: SOPProcessExtraction,
  llm: LlmCall,
  narrative: string,
  change: { question: string; answer: string; line: string; answeredId?: string; keepSop?: boolean }
): Promise<RefineResult> {
  const updatedNarrative = change.keepSop ? narrative : `${narrative.trimEnd()}\n${change.line}`;

  const raw = await llm([
    {
      role: 'user',
      content: buildRefinePrompt(updatedNarrative, JSON.stringify(stripForPrompt(process)), change.question, change.answer, change.line),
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

  // Mark the answered question (if any), keep the other open ones, add genuinely new questions.
  const previous = (process.clarifications || []).map((c) =>
    change.answeredId && c.id === change.answeredId ? { ...c, answer: change.answer.trim() } : c
  );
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
