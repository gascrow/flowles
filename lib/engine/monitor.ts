import { flowNodes, sequenceFlows } from './paths';

/**
 * "Pantau SLA": after the process runs, compare how long each step really takes with the deadline in the
 * SOP (the boundary timer from the regulation), from the engine history or an event log exported from
 * AlurKerja. Recommendations are computed by rules (no AI), and each one can be sent to the assistant as
 * a change proposal, which closes the loop design → run → measure → improve.
 */

export interface EventRow {
  caseId: string;
  activity: string;
  /** Engine activity id when known (engine history); event logs usually only carry the name. */
  activityId?: string;
  start: number;
  end?: number;
}

export interface StepStat {
  elementId?: string;
  name: string;
  cases: number;
  executions: number;
  avgMs: number;
  p90Ms: number;
  maxMs: number;
  slaMs?: number;
  slaText?: string;
  breaches: number;
  breachRate: number;
  /** Share of cases in which this step ran more than once (revision loops). */
  reworkRate: number;
  /** Still open and already past the deadline. */
  overdueOpen: number;
  /** Share of the total time spent in this step. */
  timeShare: number;
}

export interface Recommendation {
  kind: 'breach' | 'noSla' | 'rework' | 'bottleneck';
  elementId?: string;
  step: string;
  message: string;
  /** Change request for the assistant (applied only after the user confirms in the chat). */
  instruction: string;
}

export interface MonitorReport {
  cases: number;
  completedCases: number;
  avgCycleMs: number;
  casesWithBreach: number;
  steps: StepStat[];
  recommendations: Recommendation[];
  /** Log activities that match no step of the diagram. */
  unmatched: string[];
  period?: { from: number; to: number };
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** ISO 8601 duration → milliseconds (P2D, PT4H, P1DT12H, P1W). Months count as 30 days. */
export function isoToMs(iso: string | undefined): number | undefined {
  const m = iso?.trim().match(/^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m || iso === 'P') return undefined;
  const [y, mo, w, d, h, mi, s] = m.slice(1).map((v) => Number(v || 0));
  const ms = ((y * 365 + mo * 30 + w * 7 + d) * 24 + h) * HOUR + mi * 60_000 + s * 1000;
  return ms > 0 ? ms : undefined;
}

export function formatDuration(ms: number): string {
  if (!ms) return '0';
  if (ms >= DAY) return `${(ms / DAY).toFixed(1).replace('.', ',').replace(',0', '')} hari`;
  if (ms >= HOUR) return `${(ms / HOUR).toFixed(1).replace('.', ',').replace(',0', '')} jam`;
  if (ms >= 60_000) return `${Math.round(ms / 60_000)} menit`;
  return `${Math.max(1, Math.round(ms / 1000))} detik`;
}

/** Deadline per user task: the timer duration of the boundary event attached to it. */
export function deadlinesFromXml(xml: string): Map<string, { ms: number; text: string }> {
  const out = new Map<string, { ms: number; text: string }>();
  for (const m of Array.from(xml.matchAll(/<(?:bpmn:)?boundaryEvent\b([^>]*)>([\s\S]*?)<\/(?:bpmn:)?boundaryEvent>/g))) {
    const target = m[1].match(/attachedToRef="([^"]+)"/)?.[1];
    const iso = m[2].match(/<(?:bpmn:)?timeDuration\b[^>]*>([^<]+)</)?.[1]?.trim();
    const ms = isoToMs(iso);
    if (target && ms && (!out.has(target) || out.get(target)!.ms > ms)) out.set(target, { ms, text: formatDuration(ms) });
  }
  return out;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

/** Same step when the names share most of their words ("Memeriksa kelengkapan" ≈ "Periksa kelengkapan berkas"). */
function similarity(a: string, b: string): number {
  const stem = (w: string) => w.replace(/^(meng|meny|mem|men|me|ber|di|ter|pe|per)/, '').replace(/(kan|an|i)$/, '');
  const A = new Set(norm(a).map(stem));
  const B = new Set(norm(b).map(stem));
  if (!A.size || !B.size) return 0;
  const shared = Array.from(A).filter((w) => B.has(w)).length;
  return shared / Math.max(A.size, B.size);
}

// ---------- Event log CSV ----------

const COLUMN: Record<keyof Omit<EventRow, 'activityId'>, RegExp> = {
  caseId: /^(case|case ?id|kasus|id ?kasus|instance|instance ?id|process ?instance|no(mor)? ?(permohonan|pengajuan|tiket)|business ?key)$/i,
  activity: /^(activity|aktivitas|langkah|step|task|tugas|nama ?(langkah|tugas|aktivitas)|activity ?name)$/i,
  start: /^(start|mulai|start ?time|waktu ?mulai|started|start ?timestamp|dibuat|created)$/i,
  end: /^(end|selesai|end ?time|waktu ?selesai|complete|completed|end ?timestamp|finished)$/i,
};

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === sep && !quoted) {
      out.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

/** "2026-11-03 08:15", ISO, or "03/11/2026 08:15" (day first, Indonesian). */
export function parseTime(raw: string): number | undefined {
  const v = raw.trim();
  if (!v) return undefined;
  const dmy = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (dmy) {
    const [, d, mo, y, h = '0', mi = '0', s = '0'] = dmy;
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)).getTime();
  }
  const t = Date.parse(v.replace(' ', 'T'));
  return Number.isNaN(t) ? undefined : t;
}

/** Event log with one row per step execution: case, activity, start, end (any common header names). */
export function parseEventLogCsv(text: string): { rows: EventRow[]; error?: string } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], error: 'Log kosong.' };
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const header = splitCsvLine(lines[0], sep).map((h) => h.replace(/^"|"$/g, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim());
  const idx = Object.fromEntries(Object.entries(COLUMN).map(([k, re]) => [k, header.findIndex((h) => re.test(h.trim()))])) as Record<keyof typeof COLUMN, number>;
  if (idx.caseId < 0 || idx.activity < 0 || idx.start < 0) {
    return { rows: [], error: 'Kolom wajib tidak ditemukan. Butuh kolom kasus, langkah, dan waktu mulai (misalnya case_id, activity, start, end).' };
  }
  const rows: EventRow[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line, sep);
    const start = parseTime(cells[idx.start] || '');
    if (!cells[idx.caseId] || !cells[idx.activity] || start === undefined) continue;
    const end = idx.end >= 0 ? parseTime(cells[idx.end] || '') : undefined;
    rows.push({ caseId: cells[idx.caseId], activity: cells[idx.activity], start, end: end !== undefined && end >= start ? end : undefined });
  }
  return rows.length ? { rows } : { rows, error: 'Tidak ada baris yang bisa dibaca. Periksa format tanggal.' };
}

// ---------- Analysis ----------

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
}

/** Match a log row to a diagram task: by id, exact name, then by word overlap (60% of the words). */
export function activityMatcher(xml: string): (row: EventRow) => string | undefined {
  const tasks = flowNodes(xml).filter((n) => /task$/i.test(n.type) || n.type === 'userTask');
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const match = new Map<string, string | undefined>();
  return (row: EventRow): string | undefined => {
    if (row.activityId && byId.has(row.activityId)) return row.activityId;
    const key = row.activity;
    if (!match.has(key)) {
      const exact = tasks.find((t) => norm(t.name).join(' ') === norm(key).join(' '));
      let best = exact ? { id: exact.id, s: 1 } : { id: '', s: 0 };
      if (!exact) for (const t of tasks) {
        const s = similarity(t.name, key);
        if (s > best.s) best = { id: t.id, s };
      }
      match.set(key, best.s >= 0.6 ? best.id : undefined);
    }
    return match.get(key);
  };
}

export function analyzeLog(rows: EventRow[], xml: string, now = Date.now()): MonitorReport {
  const tasks = flowNodes(xml).filter((n) => /task$/i.test(n.type) || n.type === 'userTask');
  const deadlines = deadlinesFromXml(xml);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const resolve = activityMatcher(xml);

  type Acc = { name: string; elementId?: string; durations: number[]; cases: Map<string, number>; breaches: number; overdueOpen: number };
  const acc = new Map<string, Acc>();
  const unmatched = new Set<string>();
  const caseSpan = new Map<string, { from: number; to: number; open: boolean; breach: boolean }>();
  let from = Infinity;
  let to = 0;

  for (const row of rows) {
    const elementId = resolve(row);
    if (!elementId) unmatched.add(row.activity);
    const key = elementId || `log:${row.activity}`;
    const a: Acc = acc.get(key) || { name: elementId ? byId.get(elementId)!.name || row.activity : row.activity, elementId, durations: [], cases: new Map(), breaches: 0, overdueOpen: 0 };
    a.cases.set(row.caseId, (a.cases.get(row.caseId) || 0) + 1);
    const sla = elementId ? deadlines.get(elementId)?.ms : undefined;
    const span = caseSpan.get(row.caseId) || { from: row.start, to: row.end ?? row.start, open: false, breach: false };
    span.from = Math.min(span.from, row.start);
    if (row.end !== undefined) {
      const d = row.end - row.start;
      a.durations.push(d);
      if (sla && d > sla) {
        a.breaches++;
        span.breach = true;
      }
      span.to = Math.max(span.to, row.end);
      to = Math.max(to, row.end);
    } else {
      span.open = true;
      if (sla && now - row.start > sla) {
        a.overdueOpen++;
        span.breach = true;
      }
    }
    from = Math.min(from, row.start);
    caseSpan.set(row.caseId, span);
    acc.set(key, a);
  }

  const totalTime = Array.from(acc.values()).reduce((n, a) => n + a.durations.reduce((x, y) => x + y, 0), 0) || 1;
  const steps: StepStat[] = Array.from(acc.values()).map((a) => {
    const sorted = [...a.durations].sort((x, y) => x - y);
    const sum = sorted.reduce((x, y) => x + y, 0);
    const dl = a.elementId ? deadlines.get(a.elementId) : undefined;
    const repeated = Array.from(a.cases.values()).filter((n) => n > 1).length;
    return {
      elementId: a.elementId,
      name: a.name,
      cases: a.cases.size,
      executions: Array.from(a.cases.values()).reduce((x, y) => x + y, 0),
      avgMs: sorted.length ? Math.round(sum / sorted.length) : 0,
      p90Ms: percentile(sorted, 0.9),
      maxMs: sorted[sorted.length - 1] || 0,
      slaMs: dl?.ms,
      slaText: dl?.text,
      breaches: a.breaches,
      breachRate: sorted.length ? a.breaches / sorted.length : 0,
      reworkRate: a.cases.size ? repeated / a.cases.size : 0,
      overdueOpen: a.overdueOpen,
      timeShare: sum / totalTime,
    };
  });
  // Diagram order: steps follow the task order in the XML; log-only activities last.
  const order = new Map(tasks.map((t, i) => [t.id, i]));
  steps.sort((x, y) => (x.elementId ? order.get(x.elementId)! : 1e6) - (y.elementId ? order.get(y.elementId)! : 1e6));

  const recommendations: Recommendation[] = [];
  for (const s of steps.filter((x) => x.elementId)) {
    if (s.slaMs && s.breachRate >= 0.25 && s.breaches >= 2) {
      recommendations.push({
        kind: 'breach',
        elementId: s.elementId,
        step: s.name,
        message: `"${s.name}" melewati batas ${s.slaText} di ${Math.round(s.breachRate * 100)}% pelaksanaan (rata-rata ${formatDuration(s.avgMs)}, 90% selesai dalam ${formatDuration(s.p90Ms)}).`,
        instruction: `Data pelaksanaan menunjukkan langkah "${s.name}" (id ${s.elementId}) melewati batas waktu ${s.slaText} di ${Math.round(s.breachRate * 100)}% kasus, rata-rata ${formatDuration(s.avgMs)}. Tambahkan pengingat sebelum batas waktu dan eskalasi ke atasan pelaksana bila batas waktu terlewati (timer batas waktu non-interrupting yang mengarah ke langkah eskalasi). Jangan ubah langkah lain.`,
      });
    }
    if (!s.slaMs && s.avgMs >= DAY && s.cases >= 3) {
      recommendations.push({
        kind: 'noSla',
        elementId: s.elementId,
        step: s.name,
        message: `"${s.name}" belum punya batas waktu, padahal rata-rata ${formatDuration(s.avgMs)} (paling lama ${formatDuration(s.maxMs)}).`,
        instruction: `Langkah "${s.name}" (id ${s.elementId}) belum punya batas waktu dan dalam pelaksanaan rata-rata ${formatDuration(s.avgMs)}. Tambahkan batas waktu ${formatDuration(Math.max(DAY, Math.ceil(s.p90Ms / DAY) * DAY))} sebagai timer pengingat (non-interrupting) pada langkah itu. Jangan ubah langkah lain.`,
      });
    }
  }
  // One revision loop shows up on every step inside it: report it once, naming the steps.
  const looped = steps.filter((x) => x.elementId && x.reworkRate >= 0.2 && x.cases >= 3);
  if (looped.length) {
    const rate = Math.max(...looped.map((x) => x.reworkRate));
    const names = looped.map((x) => `"${x.name}"`).join(', ');
    recommendations.push({
      kind: 'rework',
      elementId: looped[0].elementId,
      step: looped[0].name,
      message: `Revisi berulang: ${names} dikerjakan lebih dari sekali di ${Math.round(rate * 100)}% kasus.`,
      instruction: `Data pelaksanaan menunjukkan alur revisi sering terjadi: ${names} diulang di ${Math.round(rate * 100)}% kasus. Kurangi revisi dengan memperjelas syarat kelengkapan di awal: tambahkan field daftar periksa kelengkapan pada form langkah ${looped[0].name ? `"${looped[0].name}" (id ${looped[0].elementId})` : 'pengajuan'}. Jangan ubah urutan langkah.`,
    });
  }
  const top = steps.filter((x) => x.elementId).sort((a, b) => b.timeShare - a.timeShare)[0];
  if (top && top.timeShare >= 0.4 && steps.filter((x) => x.elementId).length >= 3) {
    recommendations.push({
      kind: 'bottleneck',
      elementId: top.elementId,
      step: top.name,
      message: `"${top.name}" menyumbang ${Math.round(top.timeShare * 100)}% dari seluruh waktu proses: ini titik hambat utama.`,
      instruction: `Langkah "${top.name}" (id ${top.elementId}) menyumbang ${Math.round(top.timeShare * 100)}% waktu proses. Usulkan perubahan alur untuk mempercepatnya, misalnya delegasi ke pejabat pengganti bila pelaksana berhalangan, atau menjalankan pemeriksaan yang tidak saling bergantung secara paralel. Jelaskan alasannya dan jangan hapus langkah persetujuan yang diwajibkan peraturan.`,
    });
  }

  const spans = Array.from(caseSpan.values());
  const done = spans.filter((s) => !s.open);
  return {
    cases: spans.length,
    completedCases: done.length,
    avgCycleMs: done.length ? Math.round(done.reduce((n, s) => n + (s.to - s.from), 0) / done.length) : 0,
    casesWithBreach: spans.filter((s) => s.breach).length,
    steps,
    recommendations,
    unmatched: Array.from(unmatched),
    period: rows.length ? { from, to: to || from } : undefined,
  };
}

/** Engine history (Camunda 7 REST): user task executions of one process definition key. */
export function rowsFromCamundaHistory(activities: any[]): EventRow[] {
  return activities
    .filter((a) => a.activityType === 'userTask' || a.activityType === 'serviceTask')
    .map((a) => ({
      caseId: a.processInstanceId,
      activity: a.activityName || a.activityId,
      activityId: a.activityId,
      start: Date.parse(a.startTime),
      end: a.endTime ? Date.parse(a.endTime) : undefined,
    }))
    .filter((r) => !Number.isNaN(r.start));
}

/** CSV template for this diagram: the columns Flowles reads, one example row per task. */
export function logTemplateCsv(xml: string): string {
  const tasks = flowNodes(xml).filter((n) => n.type === 'userTask');
  const lines = ['case_id,activity,start,end'];
  tasks.forEach((t, i) => lines.push(`PRM-001,"${(t.name || t.id).replace(/"/g, '""')}",2026-11-0${Math.min(9, i + 1)} 08:00,2026-11-0${Math.min(9, i + 1)} 15:00`));
  return lines.join('\n') + '\n';
}

/**
 * Simulated event log for a diagram, for demos and training only (clearly labelled in the UI): 40 cases
 * that walk the diagram from the start event (a decision takes its "else" branch 1 time in 4, so revision
 * loops happen), with one step slower than its deadline. Steps reached only through a deadline timer are
 * not walked.
 */
const NEGATIVE_LABEL = /tidak|tolak|revisi|kurang|belum|gagal|batal|kembali/i;

export function simulatedLog(xml: string, seed = 7, cases = 40): EventRow[] {
  const nodes = flowNodes(xml);
  const flows = sequenceFlows(xml);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const tasks = nodes.filter((n) => n.type === 'userTask');
  if (!tasks.length) return [];
  const deadlines = deadlinesFromXml(xml);
  let x = seed;
  const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const withSla = tasks.filter((t) => deadlines.has(t.id));
  const slow = (withSla[Math.floor(withSla.length / 2)] || tasks[Math.floor(tasks.length / 2)]).id;
  const defaults = new Set(Array.from(xml.matchAll(/<(?:bpmn:)?(?:exclusive|inclusive)Gateway\b[^>]*\bdefault="([^"]+)"/g)).map((m) => m[1]));
  const start = nodes.find((n) => n.type === 'startEvent');
  const rows: EventRow[] = [];
  const start0 = Date.UTC(2026, 9, 1, 1, 0);
  for (let c = 0; c < cases; c++) {
    let t = start0 + c * 0.7 * DAY + rand() * 4 * HOUR;
    const caseId = `PRM-${String(c + 1).padStart(3, '0')}`;
    const visits = new Map<string, number>();
    const queue = start ? [start.id] : [tasks[0].id];
    for (let guard = 0; queue.length && guard < 60; guard++) {
      const id = queue.shift()!;
      const n = byId.get(id);
      if (!n) continue;
      const v = (visits.get(id) || 0) + 1;
      visits.set(id, v);
      if (n.type === 'userTask') {
        const sla = deadlines.get(id)?.ms;
        const dur = sla ? sla * (id === slow ? 0.8 + rand() * 1.4 : 0.2 + rand() * 0.6) : (2 + rand() * 30) * HOUR;
        const wait = rand() * 2 * HOUR;
        rows.push({ caseId, activity: n.name || id, start: t + wait, end: t + wait + dur });
        t += wait + dur;
      }
      if (n.type === 'endEvent') break;
      const out = flows.filter((f) => f.source === id);
      if (!out.length) continue;
      if (n.type === 'parallelGateway' || n.type === 'inclusiveGateway') {
        if (v === 1) queue.push(...out.map((f) => f.target));
        continue;
      }
      if (out.length > 1) {
        // A negative answer ("tidak lengkap", "ditolak", "revisi") 1 time in 4 on the first pass, never after,
        // so revision loops happen but always end.
        const negative = out.filter((f) => NEGATIVE_LABEL.test(f.name) || (!f.name && defaults.has(f.id)));
        const positive = out.filter((f) => !negative.includes(f));
        const pool = negative.length && (v === 1 && rand() < 0.25 || !positive.length) ? negative : positive.length ? positive : out;
        queue.push(pool[Math.floor(rand() * pool.length)].target);
      } else queue.push(out[0].target);
    }
  }
  return rows;
}
