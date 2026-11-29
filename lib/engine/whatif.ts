import { activityMatcher, analyzeLog, deadlinesFromXml, type EventRow } from './monitor';

/**
 * Simulasi what-if: before the SOP is changed, estimate the effect from the cases that really ran.
 * Every historical case is replayed with the change applied to its steps (a delegated step takes less
 * time, an escalated step never exceeds its deadline, a removed revision loop runs once, a merged step
 * disappears), then the cases are resampled (bootstrap) to give a range, not a single guess.
 * Steps are treated as sequential within a case, so time saved on a step shortens the case by as much.
 */

export type WhatIfKind = 'faster' | 'capAtSla' | 'noRework' | 'remove';

export interface WhatIfChange {
  kind: WhatIfKind;
  /** Diagram element id of the step (or the log activity name when it is not in the diagram). */
  step: string;
  /** faster: share of the step's time saved, 0..1. */
  percent?: number;
}

export interface Estimate {
  avgCycleMs: number;
  p90CycleMs: number;
  /** Share of cases with at least one step past its deadline. */
  lateShare: number;
}

export interface WhatIfResult {
  before: Estimate;
  after: Estimate;
  /** 90% bootstrap range of the new average cycle time. */
  afterRange: [number, number];
  cases: number;
  /** Plain description of the change, for the report and the chat proposal. */
  description: string;
}

interface CaseRow extends EventRow {
  elementId?: string;
  slaMs?: number;
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
}

function estimate(cases: Array<{ cycle: number; late: boolean }>): Estimate {
  const cycles = cases.map((c) => c.cycle).sort((a, b) => a - b);
  return {
    avgCycleMs: cycles.length ? cycles.reduce((a, b) => a + b, 0) / cycles.length : 0,
    p90CycleMs: percentile(cycles, 0.9),
    lateShare: cases.length ? cases.filter((c) => c.late).length / cases.length : 0,
  };
}

/** Replay every finished case with and without the change. */
function replay(rows: CaseRow[], change: WhatIfChange | null): Array<{ cycle: number; late: boolean }> {
  const byCase = new Map<string, CaseRow[]>();
  for (const r of rows) byCase.set(r.caseId, [...(byCase.get(r.caseId) || []), r]);
  const out: Array<{ cycle: number; late: boolean }> = [];
  for (const caseRows of Array.from(byCase.values())) {
    if (caseRows.some((r) => r.end === undefined)) continue; // open cases have no cycle time yet
    caseRows.sort((a, b) => a.start - b.start);
    const span = Math.max(...caseRows.map((r) => r.end!)) - Math.min(...caseRows.map((r) => r.start));
    let saved = 0;
    let late = false;
    const seen = new Set<string>();
    for (const r of caseRows) {
      const key = r.elementId || r.activity;
      const d = r.end! - r.start;
      let nd = d;
      if (change && key === change.step) {
        if (change.kind === 'faster') nd = d * (1 - Math.min(0.95, Math.max(0, change.percent || 0)));
        if (change.kind === 'capAtSla' && r.slaMs) nd = Math.min(d, r.slaMs);
        if (change.kind === 'remove') nd = 0;
        if (change.kind === 'noRework' && seen.has(key)) nd = 0;
      }
      // Removing the repeat of a step also removes the rework steps between its two runs.
      if (change?.kind === 'noRework' && seen.has(change.step) && key !== change.step && caseRows.filter((x) => (x.elementId || x.activity) === change.step).length > 1) {
        const lastRun = caseRows.filter((x) => (x.elementId || x.activity) === change.step).pop()!;
        if (r.start < lastRun.start) nd = 0;
      }
      seen.add(key);
      saved += d - nd;
      if (nd > 0 && r.slaMs && nd > r.slaMs) late = true;
    }
    out.push({ cycle: Math.max(0, span - saved), late });
  }
  return out;
}

/** Deterministic resampling, so the same data gives the same range. */
function bootstrap(values: number[], rounds = 400, seed = 11): [number, number] {
  if (!values.length) return [0, 0];
  let x = seed;
  const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const means: number[] = [];
  for (let i = 0; i < rounds; i++) {
    let sum = 0;
    for (let j = 0; j < values.length; j++) sum += values[Math.floor(rand() * values.length)];
    means.push(sum / values.length);
  }
  means.sort((a, b) => a - b);
  return [percentile(means, 0.05), percentile(means, 0.95)];
}

export function describeChange(change: WhatIfChange, stepName: string): string {
  switch (change.kind) {
    case 'faster':
      return `"${stepName}" ${Math.round((change.percent || 0) * 100)}% lebih cepat (misalnya didelegasikan ke pejabat pelaksana harian)`;
    case 'capAtSla':
      return `"${stepName}" selalu selesai dalam batas waktunya (eskalasi berjalan efektif)`;
    case 'noRework':
      return `revisi pada "${stepName}" dihilangkan (syarat kelengkapan dicek sejak pengajuan)`;
    case 'remove':
      return `"${stepName}" digabung ke langkah lain atau dihapus`;
  }
}

export function simulateWhatIf(rows: EventRow[], xml: string, change: WhatIfChange): WhatIfResult {
  const report = analyzeLog(rows, xml);
  const resolve = activityMatcher(xml);
  const deadlines = deadlinesFromXml(xml);
  const enriched: CaseRow[] = rows.map((r) => {
    const elementId = resolve(r);
    return { ...r, elementId, slaMs: elementId ? deadlines.get(elementId)?.ms : undefined };
  });
  const before = replay(enriched, null);
  const after = replay(enriched, change);
  const stepName = report.steps.find((s) => (s.elementId || s.name) === change.step)?.name || change.step;
  return {
    before: estimate(before),
    after: estimate(after),
    afterRange: bootstrap(after.map((c) => c.cycle)),
    cases: after.length,
    description: describeChange(change, stepName),
  };
}
