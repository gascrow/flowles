import type { ProcessElement, SOPProcessExtraction } from '../types/process';
import { applySla, slaLine } from '../validation/approvals';
import { findSlaInReferences } from './sla';
import { legalTitle } from './legal';
import type { ReferenceDoc } from './retrieve';
import { toIsoDuration } from '../bpmn/executable';

/**
 * Dampak perubahan peraturan: when a regulation is revised, compare the two versions article by article
 * and find every SOP step whose deadline or basis comes from a changed article, across all the user's
 * diagrams. A changed deadline can be applied in one click (by code: the timer and the SOP line change,
 * no AI). Organisations with hundreds of SOPs otherwise find these by reading every SOP again.
 */

export interface ArticleChange {
  locator: string;
  kind: 'changed' | 'added' | 'removed';
  before?: string;
  after?: string;
  /** Deadlines written in the article ("2 hari kerja"), before and after. */
  deadlinesBefore: string[];
  deadlinesAfter: string[];
}

export interface RegulationDiff {
  changes: ArticleChange[];
  unchanged: number;
  /** False when neither version has "Pasal" headings (not a regulation-style document). */
  hasArticles: boolean;
}

export interface StepImpact {
  elementId: string;
  step: string;
  actor?: string;
  kind: 'deadline' | 'new' | 'removed' | 'review';
  locator: string;
  /** Deadline set in the diagram now (timer or SLA), as written or ISO. */
  current?: string;
  before?: string;
  after?: string;
  afterIso?: string;
  quote?: string;
  /** Formal title of the new regulation, for the SOP line. */
  source?: string;
}

const ARTICLE = /^\s*Pasal\s+(\d+[A-Za-z]?)\s*$/i;
const BREAK = /^\s*(BAB\s+[IVXLC\d]+|BAGIAN\s+\w+|Paragraf\s+\d+|LAMPIRAN)\b/i;
const DEADLINE_G = /\b(?:paling\s+lama|paling\s+lambat|selambat-lambatnya|dalam\s+jangka\s+waktu|dalam\s+waktu|maksimal|maksimum)\s+(\d+)\s*(?:\([^)]{1,30}\)\s*)?(menit|jam|hari\s+kerja|hari|minggu|pekan|bulan)\b/gi;

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** "Pasal 5" → its text, in document order. Headings like "BAB II" end an article. */
export function splitArticles(text: string): Map<string, string> {
  const out = new Map<string, string>();
  let current: string | null = null;
  let buf: string[] = [];
  const flush = () => {
    if (current) out.set(current, squash(buf.join(' ')));
    buf = [];
  };
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(ARTICLE);
    if (m) {
      flush();
      current = `Pasal ${m[1]}`;
      continue;
    }
    if (BREAK.test(line)) {
      flush();
      current = null;
      continue;
    }
    if (current && line.trim()) buf.push(line.trim());
  }
  flush();
  return out;
}

export function deadlinesIn(text: string): string[] {
  return Array.from(text.matchAll(DEADLINE_G)).map((m) => `${m[1]} ${m[2].replace(/\s+/g, ' ').toLowerCase()}`);
}

export function diffRegulation(oldText: string, newText: string): RegulationDiff {
  const a = splitArticles(oldText);
  const b = splitArticles(newText);
  const changes: ArticleChange[] = [];
  let unchanged = 0;
  const keys = Array.from(new Set([...Array.from(a.keys()), ...Array.from(b.keys())]));
  const num = (k: string) => parseInt(k.replace(/\D/g, ''), 10) || 0;
  keys.sort((x, y) => num(x) - num(y) || x.localeCompare(y));
  for (const key of keys) {
    const before = a.get(key);
    const after = b.get(key);
    if (before !== undefined && after !== undefined && before.toLowerCase() === after.toLowerCase()) {
      unchanged++;
      continue;
    }
    changes.push({
      locator: key,
      kind: before === undefined ? 'added' : after === undefined ? 'removed' : 'changed',
      before,
      after,
      deadlinesBefore: before ? deadlinesIn(before) : [],
      deadlinesAfter: after ? deadlinesIn(after) : [],
    });
  }
  return { changes, unchanged, hasArticles: a.size + b.size > 0 };
}

/** Word-level diff for display: runs of kept, removed and added words. */
export function wordDiff(before: string, after: string): Array<{ op: 'same' | 'del' | 'add'; text: string }> {
  const x = before.split(/\s+/).filter(Boolean);
  const y = after.split(/\s+/).filter(Boolean);
  if (x.length * y.length > 250_000) return [{ op: 'del', text: before }, { op: 'add', text: after }];
  const dp: number[][] = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: Array<{ op: 'same' | 'del' | 'add'; text: string }> = [];
  const push = (op: 'same' | 'del' | 'add', w: string) => {
    const last = out[out.length - 1];
    if (last && last.op === op) last.text += ` ${w}`;
    else out.push({ op, text: w });
  };
  let i = 0;
  let j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) {
      push('same', x[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push('del', x[i++]);
    else push('add', y[j++]);
  }
  while (i < x.length) push('del', x[i++]);
  while (j < y.length) push('add', y[j++]);
  return out;
}

const currentDeadline = (process: SOPProcessExtraction, task: ProcessElement): string | undefined => {
  const timer = process.elements.find((e) => e.type === 'boundaryTimerEvent' && e.attachedToRef === task.id);
  return task.slaDuration || timer?.timerDuration || undefined;
};

/** Same duration in two notations ("2 hari kerja" vs "P2D")? */
const sameDuration = (a: string | undefined, iso: string | undefined) => Boolean(a && iso && (a === iso || toIsoDuration(a) === iso));

/**
 * Steps of one process affected by the revision. A step is matched to an article the same way deadlines
 * are found (its position is the subject and the sentence describes its action), in the old and in the
 * new version; steps that cite a changed article in their SOP line are flagged for review too.
 */
export function impactOnProcess(
  process: SOPProcessExtraction,
  oldDoc: ReferenceDoc,
  newDoc: ReferenceDoc,
  diff: RegulationDiff
): StepImpact[] {
  const changed = new Map(diff.changes.map((c) => [c.locator, c]));
  const oldTitle = legalTitle(oldDoc) || oldDoc.title;
  const out: StepImpact[] = [];
  for (const task of process.elements.filter((e) => e.type === 'userTask' || e.type === 'manualTask')) {
    const step = { id: task.id, name: task.name, actor: task.actor };
    const was = findSlaInReferences(step, [oldDoc]);
    const now = findSlaInReferences(step, [newDoc]);
    const current = currentDeadline(process, task);
    const base = { elementId: task.id, step: task.name, actor: task.actor, current };
    if (was && now && was.iso !== now.iso) {
      if (!sameDuration(current, now.iso)) {
        out.push({ ...base, kind: 'deadline', locator: now.locator, before: was.duration, after: now.duration, afterIso: now.iso, quote: now.quote, source: now.source });
      }
      continue;
    }
    if (!was && now) {
      if (!sameDuration(current, now.iso)) {
        out.push({ ...base, kind: 'new', locator: now.locator, after: now.duration, afterIso: now.iso, quote: now.quote, source: now.source });
      }
      continue;
    }
    if (was && !now) {
      out.push({ ...base, kind: 'removed', locator: was.locator, before: was.duration, quote: was.quote });
      continue;
    }
    // Same deadline, but the article text changed, or the SOP line cites a changed article of this regulation.
    const timer = process.elements.find((e) => e.type === 'boundaryTimerEvent' && e.attachedToRef === task.id);
    const cited = [task.sourceText, timer?.sourceText].filter(Boolean).join(' ');
    const citedChange = Array.from(changed.keys()).find((loc) => new RegExp(`\\b${loc}\\b`, 'i').test(cited) && cited.includes(oldTitle.slice(0, 20)));
    const loc = was && changed.has(was.locator) ? was.locator : citedChange;
    if (loc) out.push({ ...base, kind: 'review', locator: loc, before: was?.duration, after: now?.duration, quote: changed.get(loc)?.after || changed.get(loc)?.before });
  }
  return out;
}

/**
 * Apply a new deadline from the revised regulation: the old "Batas waktu" SOP line of this step is
 * replaced (not kept next to the new one), the timer gets the new duration.
 */
export function applyDeadlineUpdate(process: SOPProcessExtraction, impact: StepImpact): SOPProcessExtraction | null {
  if (!impact.after) return null;
  const task = process.elements.find((e) => e.id === impact.elementId);
  if (!task) return null;
  const prefix = `Batas waktu: Langkah "${task.name.trim()}"`;
  const cleaned: SOPProcessExtraction = {
    ...process,
    sopNarrative: process.sopNarrative
      ?.split('\n')
      .filter((l) => !l.trim().startsWith(prefix))
      .join('\n'),
  };
  return applySla(cleaned, task.id, impact.after, slaLine(task, impact.after, { locator: impact.locator, title: impact.source }));
}
