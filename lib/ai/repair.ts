import type { SOPProcessExtraction } from '../types/process';
import { parseLlmProcessJsonDetailed } from './llmOutput';
import { buildExtractionPrompt, buildRepairPrompt } from './prompt';
import { analyzeProcess, issuesForAi, QualityIssue, QualityReport } from '../validation/quality';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** One chat completion; resolves to the answer text, or null when the model could not be reached. */
export type LlmCall = (messages: LlmMessage[]) => Promise<string | null>;

export interface RepairRound {
  round: number;
  kind: 'extract' | 'repair';
  /** Why the answer could not be used as a process graph, when it could not. */
  parseError?: string;
  /** Findings the LLM has to fix on the candidate of this round (empty when unusable). */
  issues: Array<Pick<QualityIssue, 'rule' | 'severity' | 'message' | 'elementId'>>;
  score: number | null;
  /** Whether this round's candidate replaced the best one so far. */
  accepted: boolean;
}

export interface SelfRepairResult {
  process: SOPProcessExtraction | null;
  rounds: RepairRound[];
  /** AI-fixable findings on the first usable candidate, and on the final one. */
  issuesBefore: number | null;
  issuesAfter: number | null;
  scoreBefore: number | null;
  scoreAfter: number | null;
}

const brief = (issues: QualityIssue[]) =>
  issues.map(({ rule, severity, message, elementId }) => ({ rule, severity, message, elementId }));

/** Fewer AI-fixable findings wins; on a tie, the higher overall quality score wins. */
function isBetter(a: QualityReport, b: QualityReport): boolean {
  const na = issuesForAi(a).length;
  const nb = issuesForAi(b).length;
  return na < nb || (na === nb && a.score > b.score);
}

/**
 * Extract a process from an SOP with the LLM, then loop: check the candidate against the bpmn.id
 * rules, send the findings back, and keep the corrected answer only when it is better. Stops when
 * nothing is left to fix or after `maxRepairs` repair calls. Structural issues the normalizer fixes
 * deterministically are not sent to the LLM.
 */
export async function extractWithSelfRepair(
  narrative: string,
  llm: LlmCall,
  options: {
    maxRepairs?: number;
    orgType?: 'pemerintah' | 'perusahaan';
    reference?: { title: string; text: string };
    /** Relevant sections of the user's reference documents (prompt block). */
    sources?: string;
  } & RepairHooks = {}
): Promise<SelfRepairResult> {
  const prompt = buildExtractionPrompt(narrative, options.orgType, options.reference, options.sources);
  const raw = await llm([{ role: 'user', content: prompt }]);
  const first = parseLlmProcessJsonDetailed(raw);
  const rounds = trackedRounds(options.onRound);

  if (!first.process) {
    rounds.push({ round: 0, kind: 'extract', parseError: first.error, issues: [], score: null, accepted: false });
    // One retry that only asks for valid JSON before giving up.
    if (raw !== null) {
      const retry = await llm([
        { role: 'user', content: prompt },
        { role: 'assistant', content: raw },
        { role: 'user', content: `Jawaban tersebut tidak dapat dipakai: ${first.error} Kembalikan JSON lengkap sesuai skema, tanpa teks lain.` },
      ]);
      const second = parseLlmProcessJsonDetailed(retry);
      if (!second.process) {
        rounds.push({ round: 1, kind: 'repair', parseError: second.error, issues: [], score: null, accepted: false });
        return { process: null, rounds, issuesBefore: null, issuesAfter: null, scoreBefore: null, scoreAfter: null };
      }
      return continueRepair({ ...second.process, sopNarrative: narrative }, narrative, llm, options.maxRepairs ?? 2, rounds, 1, options);
    }
    return { process: null, rounds, issuesBefore: null, issuesAfter: null, scoreBefore: null, scoreAfter: null };
  }

  return continueRepair({ ...first.process, sopNarrative: narrative }, narrative, llm, options.maxRepairs ?? 2, rounds, 0, options);
}

/** Repair an existing process (e.g. after manual edits) with the same loop. */
export async function repairProcess(
  process: SOPProcessExtraction,
  llm: LlmCall,
  options: { maxRepairs?: number; narrative?: string } & RepairHooks = {}
): Promise<SelfRepairResult> {
  const narrative = options.narrative ?? process.sopNarrative;
  return continueRepair({ ...process, sopNarrative: narrative }, narrative, llm, options.maxRepairs ?? 2, trackedRounds(options.onRound), 0, options);
}

/** Progress callbacks for the process log (each round as it finishes, each repair request as it starts). */
export interface RepairHooks {
  onRound?: (round: RepairRound) => void;
  onRepairStart?: (round: number, findings: number) => void;
}

/** A rounds list that reports every round the moment it is recorded. */
function trackedRounds(onRound?: (round: RepairRound) => void): RepairRound[] {
  const rounds: RepairRound[] = [];
  if (!onRound) return rounds;
  const push = rounds.push.bind(rounds);
  rounds.push = (...items: RepairRound[]) => {
    const n = push(...items);
    items.forEach((r) => onRound(r));
    return n;
  };
  return rounds;
}

async function continueRepair(
  start: SOPProcessExtraction,
  narrative: string | undefined,
  llm: LlmCall,
  maxRepairs: number,
  rounds: RepairRound[],
  firstRound: number,
  hooks: RepairHooks = {}
): Promise<SelfRepairResult> {
  let best = start;
  let bestReport = analyzeProcess(best);
  const initialReport = bestReport;
  rounds.push({
    round: firstRound,
    kind: firstRound === 0 ? 'extract' : 'repair',
    issues: brief(issuesForAi(bestReport)),
    score: bestReport.score,
    accepted: true,
  });

  for (let i = 1; i <= maxRepairs; i++) {
    const todo = issuesForAi(bestReport);
    if (todo.length === 0) break;

    hooks.onRepairStart?.(firstRound + i, todo.length);
    const answer = await llm([
      { role: 'user', content: buildRepairPrompt(narrative, JSON.stringify(stripForPrompt(best)), todo) },
    ]);
    if (answer === null) break; // model unreachable: keep what we have
    const parsed = parseLlmProcessJsonDetailed(answer);
    const round = firstRound + i;
    if (!parsed.process) {
      rounds.push({ round, kind: 'repair', parseError: parsed.error, issues: [], score: null, accepted: false });
      continue;
    }
    const candidate: SOPProcessExtraction = {
      ...parsed.process,
      sopNarrative: start.sopNarrative ?? narrative,
      // The repair prompt is about fixing findings; keep the questions from the extraction.
      clarifications: parsed.process.clarifications?.length ? parsed.process.clarifications : best.clarifications,
    };
    const report = analyzeProcess(candidate);
    const accepted = isBetter(report, bestReport);
    rounds.push({ round, kind: 'repair', issues: brief(issuesForAi(report)), score: report.score, accepted });
    if (accepted) {
      best = candidate;
      bestReport = report;
    }
  }

  return {
    process: best,
    rounds,
    issuesBefore: issuesForAi(initialReport).length,
    issuesAfter: issuesForAi(bestReport).length,
    scoreBefore: initialReport.score,
    scoreAfter: bestReport.score,
  };
}

/** Keep the prompt small: drop the narrative and derived executable fields the generator recomputes. */
export function stripForPrompt(p: SOPProcessExtraction) {
  return {
    processName: p.processName,
    elements: p.elements.map(({ formFields, ...e }) => e),
    flows: p.flows.map(({ expression, ...f }) => f),
  };
}
