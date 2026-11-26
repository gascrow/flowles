import { promises as fs } from 'fs';
import path from 'path';
import { isLocalModelId } from '../ai/models';

/**
 * Usage log of every model call Flowles makes (Admin dashboard > Pemakaian AI). One JSON line per call:
 * when, which model, cloud or local, which feature, outcome, time and tokens. No SOP text or prompt is
 * stored. The file keeps roughly the last 20 000 calls.
 */
export interface UsageRecord {
  ts: number;
  model: string;
  source: 'cloud' | 'onprem';
  feature: string;
  outcome: 'ok' | 'busy' | 'exhausted' | 'failed';
  ms: number;
  promptTokens: number;
  completionTokens: number;
}

const FILE = path.join(process.cwd(), '.data', 'ai-usage.jsonl');
const MAX_LINES = 20000;

export function usageFrom(data: any): { promptTokens: number; completionTokens: number } {
  const u = data?.usage || {};
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return { promptTokens: n(u.prompt_tokens ?? u.input_tokens), completionTokens: n(u.completion_tokens ?? u.output_tokens) };
}

let writing: Promise<void> = Promise.resolve();

export function recordUsage(r: Omit<UsageRecord, 'ts' | 'source'> & { source?: UsageRecord['source'] }): void {
  const rec: UsageRecord = { ts: Date.now(), source: r.source || (isLocalModelId(r.model) ? 'onprem' : 'cloud'), ...r } as UsageRecord;
  // Writes are chained so lines never interleave; a failed write never breaks the model call.
  writing = writing
    .then(async () => {
      await fs.mkdir(path.dirname(FILE), { recursive: true });
      await fs.appendFile(FILE, JSON.stringify(rec) + '\n', { encoding: 'utf8', mode: 0o600 });
      const stat = await fs.stat(FILE);
      if (stat.size > 4_000_000) {
        const lines = (await fs.readFile(FILE, 'utf8')).trim().split('\n');
        await fs.writeFile(FILE, lines.slice(-MAX_LINES / 2).join('\n') + '\n', { encoding: 'utf8', mode: 0o600 });
      }
    })
    .catch(() => undefined);
}

export async function readUsage(sinceMs: number): Promise<UsageRecord[]> {
  try {
    const out: UsageRecord[] = [];
    for (const line of (await fs.readFile(FILE, 'utf8')).split('\n')) {
      if (!line) continue;
      try {
        const r = JSON.parse(line);
        if (r.ts >= sinceMs) out.push(r);
      } catch {
        // skip a broken line
      }
    }
    return out;
  } catch {
    return [];
  }
}

export interface UsageSummary {
  days: Array<{ date: string; cloudTokens: number; localTokens: number; cloudCalls: number; localCalls: number; failed: number }>;
  models: Array<{ model: string; source: 'cloud' | 'onprem'; calls: number; tokens: number; avgMs: number; failed: number }>;
  features: Array<{ feature: string; calls: number; tokens: number }>;
  totals: { calls: number; tokens: number; cloudTokens: number; localTokens: number; failed: number; avgMs: number; failedShare: number };
}

const dayKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Per day (oldest first, every day present), per model and per feature, for the last `days` days. */
export function summarizeUsage(records: UsageRecord[], days: number, now = Date.now()): UsageSummary {
  const dayList: UsageSummary['days'] = [];
  const index = new Map<string, UsageSummary['days'][number]>();
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(now - i * 86400000);
    const row = { date: key, cloudTokens: 0, localTokens: 0, cloudCalls: 0, localCalls: 0, failed: 0 };
    dayList.push(row);
    index.set(key, row);
  }
  const models = new Map<string, { model: string; source: 'cloud' | 'onprem'; calls: number; tokens: number; totalMs: number; okCalls: number; failed: number }>();
  const features = new Map<string, { feature: string; calls: number; tokens: number }>();
  let okMs = 0;
  let okCalls = 0;
  let failed = 0;
  for (const r of records) {
    const tokens = r.promptTokens + r.completionTokens;
    const ok = r.outcome === 'ok';
    const day = index.get(dayKey(r.ts));
    if (day) {
      if (r.source === 'onprem') {
        day.localTokens += tokens;
        day.localCalls++;
      } else {
        day.cloudTokens += tokens;
        day.cloudCalls++;
      }
      if (!ok) day.failed++;
    }
    const m = models.get(r.model) || { model: r.model, source: r.source, calls: 0, tokens: 0, totalMs: 0, okCalls: 0, failed: 0 };
    m.calls++;
    m.tokens += tokens;
    if (ok) {
      m.totalMs += r.ms;
      m.okCalls++;
      okMs += r.ms;
      okCalls++;
    } else {
      m.failed++;
      failed++;
    }
    models.set(r.model, m);
    const f = features.get(r.feature) || { feature: r.feature, calls: 0, tokens: 0 };
    f.calls++;
    f.tokens += tokens;
    features.set(r.feature, f);
  }
  const cloudTokens = dayList.reduce((a, d) => a + d.cloudTokens, 0);
  const localTokens = dayList.reduce((a, d) => a + d.localTokens, 0);
  return {
    days: dayList,
    models: Array.from(models.values())
      .map(({ totalMs, okCalls: n, ...m }) => ({ ...m, avgMs: n ? Math.round(totalMs / n) : 0 }))
      .sort((a, b) => b.tokens - a.tokens || b.calls - a.calls),
    features: Array.from(features.values()).sort((a, b) => b.calls - a.calls),
    totals: {
      calls: records.length,
      tokens: cloudTokens + localTokens,
      cloudTokens,
      localTokens,
      failed,
      avgMs: okCalls ? Math.round(okMs / okCalls) : 0,
      failedShare: records.length ? failed / records.length : 0,
    },
  };
}
