import type { SOPProcessExtraction } from '../types/process';
import type { RepairRound } from './repair';
import type { QualityReport } from '../validation/quality';
import type { BpmnLintResult } from '../bpmn/lint';
import { analyzeApprovals, approvalSummary } from '../validation/approvals';

/**
 * Process log: what the pipeline actually did for one request (model calls, validation, quality
 * findings, self-repair rounds, normalization, executable enrichment, bpmnlint). Shown in the editor's
 * log panel. Every line comes from a real step; nothing is a simulated "thinking" message.
 */
export type LogLevel = 'info' | 'ok' | 'warn' | 'error';

export interface PipelineEvent {
  /** Epoch milliseconds. */
  at: number;
  stage: string;
  message: string;
  level: LogLevel;
}

/** An event reported by the LLM client for each attempt. */
export interface LlmEvent {
  kind: 'answer' | 'busy' | 'exhausted' | 'failed' | 'fallback' | 'aborted';
  model: string;
  ms?: number;
  detail?: string;
}

export class PipelineLog {
  readonly events: PipelineEvent[] = [];
  /** Receives each line the moment it is logged (used to stream the log to the browser). */
  listener?: (event: PipelineEvent) => void;
  log(stage: string, message: string, level: LogLevel = 'info') {
    const event = { at: Date.now(), stage, message, level };
    this.events.push(event);
    this.listener?.(event);
  }
  /** Turn LLM client events into log lines. */
  onLlmEvent = (e: LlmEvent) => {
    if (e.kind === 'answer') this.log('model', `${e.model} menjawab dalam ${((e.ms || 0) / 1000).toFixed(1)} s`, 'ok');
    else if (e.kind === 'busy') this.log('model', `${e.model} sibuk (${e.detail || '429/503'}), mencoba lagi`, 'warn');
    else if (e.kind === 'exhausted') this.log('model', `${e.model} kehabisan kuota, pindah ke model cadangan`, 'warn');
    else if (e.kind === 'failed') this.log('model', `${e.model} gagal: ${e.detail || 'tidak diketahui'}`, 'error');
    else if (e.kind === 'fallback') this.log('model', `Model cadangan ${e.model} dipakai`, 'warn');
    else if (e.kind === 'aborted') this.log('model', 'Permintaan ke model dihentikan pengguna', 'warn');
  };
}

const uniq = (xs: string[]) => Array.from(new Set(xs));

/** Extraction and self-repair rounds: parse result, findings by rule, score, accepted or not. */
export function logRepairRounds(log: PipelineLog, rounds: RepairRound[]) {
  for (const r of rounds) {
    const label = r.kind === 'extract' ? 'ekstraksi' : `perbaikan ${r.round}`;
    if (r.parseError) {
      log.log(r.kind === 'extract' ? 'validasi' : 'perbaikan', `${label}: jawaban tidak dapat dipakai (${r.parseError})`, 'error');
      continue;
    }
    const rules = uniq(r.issues.map((i) => i.rule));
    const findings = r.issues.length
      ? `${r.issues.length} temuan untuk AI: ${rules.slice(0, 4).join(', ')}${rules.length > 4 ? ', …' : ''}`
      : 'tidak ada temuan untuk AI';
    if (r.kind === 'extract') {
      log.log('validasi', 'JSON sesuai skema proses', 'ok');
      log.log('kualitas', `skor bpmn.id ${r.score ?? '-'} · ${findings}`, r.issues.length ? 'warn' : 'ok');
    } else {
      log.log(
        'perbaikan',
        `putaran ${r.round}: skor ${r.score ?? '-'} · ${findings} · ${r.accepted ? 'diterima (lebih baik)' : 'ditolak (tidak lebih baik)'}`,
        r.accepted ? 'ok' : 'warn'
      );
    }
  }
}

/** What normalization and executable enrichment added to the model's graph. */
export function logPreparation(log: PipelineLog, before: SOPProcessExtraction, after: SOPProcessExtraction) {
  const gateways = (p: SOPProcessExtraction) => p.elements.filter((e) => e.type.endsWith('Gateway')).length;
  const addedGateways = gateways(after) - gateways(before);
  log.log(
    'normalisasi',
    addedGateways > 0 ? `+${addedGateways} gateway eksplisit (split/join)` : 'struktur sudah eksplisit, tidak ada gateway tambahan',
    'ok'
  );
  const defaults = after.flows.filter((f) => f.isDefault).length;
  const expressions = after.flows.filter((f) => f.expression).length;
  const timers = after.elements.filter((e) => e.type === 'intermediateTimerEvent' || e.type === 'boundaryTimerEvent').length;
  const userTasks = after.elements.filter((e) => e.type === 'userTask');
  const assigned = userTasks.filter((e) => e.actor).length;
  log.log(
    'executable',
    `${defaults} default flow, ${expressions} ekspresi kondisi JUEL, ${timers} timer, ${assigned}/${userTasks.length} user task punya penanggung jawab`,
    'ok'
  );
}

export function logQuality(log: PipelineLog, report: QualityReport) {
  const coverage = report.coverage ? ` · cakupan SOP ${report.coverage.covered}/${report.coverage.steps} kalimat (${report.coverage.percent}%)` : '';
  log.log(
    'kualitas',
    `skor akhir ${report.score}/100 · ${report.errors} galat, ${report.warnings} peringatan${coverage}`,
    report.errors ? 'warn' : 'ok'
  );
}

/** Approval layers, approvals without a deadline and the maximum duration (computed by code). */
export function logApprovals(log: PipelineLog, process: SOPProcessExtraction) {
  const a = analyzeApprovals(process);
  if (!a.approvals.length) return;
  log.log('sla', approvalSummary(a), a.withoutSla.length ? 'warn' : 'ok');
}

export function logLint(log: PipelineLog, result: BpmnLintResult) {
  const rules = uniq(result.issues.map((i) => i.rule)).slice(0, 4);
  log.log(
    'bpmnlint',
    result.errors || result.warnings
      ? `${result.errors} galat, ${result.warnings} peringatan (${rules.join(', ')})`
      : '0 galat, 0 peringatan · siap diimpor ke AlurKerja / Camunda 7',
    result.errors ? 'error' : result.warnings ? 'warn' : 'ok'
  );
}
