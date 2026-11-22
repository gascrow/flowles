'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SOPProcessExtraction } from '@/lib/types/process';
import { autoRepairBpmnProcess } from '@/lib/validation/bpmnValidator';
import { analyzeProcess, QualityIssue } from '@/lib/validation/quality';
import { prepareProcess } from '@/lib/bpmn/executable';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  Sparkles,
  ShieldCheck,
  ExternalLink,
  Loader2,
  Cpu,
} from 'lucide-react';

interface ValidationModalProps {
  isOpen: boolean;
  onClose: () => void;
  processData: SOPProcessExtraction | null;
  onApplyRepairedProcess: (repaired: SOPProcessExtraction) => void;
}

interface LintResponse {
  errors: number;
  warnings: number;
  issues: Array<{ rule: string; elementId: string; message: string; severity: 'error' | 'warning' }>;
}

interface RepairSummary {
  engine: string;
  issuesBefore: number | null;
  issuesAfter: number | null;
  scoreBefore: number;
  scoreAfter: number;
  rounds: number;
}

const FIXER_LABEL: Record<QualityIssue['fixableBy'], string> = {
  auto: 'Diperbaiki otomatis',
  ai: 'Bisa diperbaiki AI',
  user: 'Perlu keputusan Anda',
};

const SEVERITY_STYLE: Record<QualityIssue['severity'], string> = {
  error: 'bg-rose-50/70 border-rose-200 text-rose-900 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-100',
  warning: 'bg-amber-50/70 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-100',
  info: 'bg-sky-50/70 border-sky-200 text-sky-900 dark:bg-sky-950/30 dark:border-sky-900 dark:text-sky-100',
};

function SeverityIcon({ severity }: { severity: QualityIssue['severity'] }) {
  if (severity === 'error') return <AlertCircle size={16} className="text-rose-600 flex-shrink-0 mt-0.5" />;
  if (severity === 'warning') return <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />;
  return <Info size={16} className="text-sky-600 flex-shrink-0 mt-0.5" />;
}

function scoreTone(score: number) {
  if (score >= 90) return 'text-emerald-600 dark:text-emerald-400';
  if (score >= 70) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

export const ValidationModal: React.FC<ValidationModalProps> = ({
  isOpen,
  onClose,
  processData,
  onApplyRepairedProcess,
}) => {
  // Check what is actually rendered: the normalized, executable process.
  const prepared = useMemo(() => (processData ? prepareProcess(processData) : null), [processData]);
  const report = useMemo(() => (prepared ? analyzeProcess(prepared) : null), [prepared]);

  const [lint, setLint] = useState<LintResponse | null>(null);
  const [lintError, setLintError] = useState<string | null>(null);
  const [repairing, setRepairing] = useState(false);
  const [repairError, setRepairError] = useState<string | null>(null);
  const [summary, setSummary] = useState<RepairSummary | null>(null);

  useEffect(() => {
    if (!isOpen || !processData) return;
    let cancelled = false;
    setLint(null);
    setLintError(null);
    fetch('/api/lint-bpmn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ xml: generateBpmnXml(processData) }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (cancelled) return;
        if (res.ok) setLint(json);
        else setLintError(json.error || 'Lint gagal dijalankan.');
      })
      .catch(() => !cancelled && setLintError('Lint gagal dijalankan.'));
    return () => {
      cancelled = true;
    };
  }, [isOpen, processData]);

  useEffect(() => {
    if (!isOpen) {
      setSummary(null);
      setRepairError(null);
    }
  }, [isOpen]);

  if (!isOpen || !processData || !report) return null;

  const aiFixable = report.issues.filter((i) => i.fixableBy === 'ai').length;

  const handleAiRepair = async () => {
    setRepairing(true);
    setRepairError(null);
    try {
      const res = await fetch('/api/repair-bpmn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ processData, narrative: processData.sopNarrative }),
      });
      const json = await res.json();
      if (res.status === 503) {
        // No model configured: fall back to the deterministic repair.
        onApplyRepairedProcess(prepareProcess(autoRepairBpmnProcess(processData)));
        setRepairError('Model AI belum dikonfigurasi. Perbaikan struktur otomatis diterapkan.');
        return;
      }
      if (!res.ok) throw new Error(json.error || 'Perbaikan gagal.');
      setSummary({
        engine: json.engine,
        issuesBefore: json.selfRepair?.issuesBefore ?? null,
        issuesAfter: json.selfRepair?.issuesAfter ?? null,
        scoreBefore: report.score,
        scoreAfter: json.quality?.score ?? report.score,
        rounds: Math.max(0, (json.selfRepair?.rounds?.length ?? 1) - 1),
      });
      onApplyRepairedProcess(json.processData);
    } catch (err: any) {
      setRepairError(err?.message || 'Perbaikan gagal.');
    } finally {
      setRepairing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[85vh] overflow-hidden transition-colors">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between bg-neutral-50/80 dark:bg-neutral-800/60">
          <div className="flex items-center space-x-2">
            <ShieldCheck size={18} className="text-blue-600 dark:text-blue-400" />
            <span className="font-bold text-neutral-900 dark:text-white text-sm">Pemeriksaan Kualitas BPMN</span>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">aturan bpmn.id + bpmnlint</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Score + engine readiness */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center space-x-4">
              <div className={`text-4xl font-bold tabular-nums ${scoreTone(report.score)}`}>{report.score}</div>
              <div className="text-neutral-700 dark:text-neutral-300">
                <p className="font-semibold text-sm text-neutral-900 dark:text-white">Skor kualitas proses</p>
                <p className="mt-0.5 tabular-nums">
                  {report.errors} galat · {report.warnings} peringatan · {report.infos} saran
                </p>
                {report.coverage && (
                  <p className="mt-0.5 tabular-nums">
                    Cakupan SOP: {report.coverage.covered}/{report.coverage.steps} kalimat ({report.coverage.percent}%)
                  </p>
                )}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center space-x-3">
              <Cpu size={22} className="text-neutral-500 flex-shrink-0" />
              <div className="text-neutral-700 dark:text-neutral-300">
                <p className="font-semibold text-sm text-neutral-900 dark:text-white">Siap dijalankan engine</p>
                {lint ? (
                  lint.errors === 0 ? (
                    <p className="mt-0.5 text-emerald-700 dark:text-emerald-400 flex items-center space-x-1">
                      <CheckCircle2 size={13} />
                      <span className="tabular-nums">bpmnlint: 0 galat, {lint.warnings} peringatan</span>
                    </p>
                  ) : (
                    <p className="mt-0.5 text-rose-700 dark:text-rose-400 tabular-nums">
                      bpmnlint: {lint.errors} galat, {lint.warnings} peringatan
                    </p>
                  )
                ) : lintError ? (
                  <p className="mt-0.5 text-rose-700 dark:text-rose-400">{lintError}</p>
                ) : (
                  <p className="mt-0.5 flex items-center space-x-1">
                    <Loader2 size={12} className="animate-spin" />
                    <span>Memeriksa XML...</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Repair result */}
          {summary && (
            <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 flex items-start space-x-2.5">
              <Sparkles size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                AI ({summary.engine}) memperbaiki diagram dalam {summary.rounds} putaran.
                {summary.issuesBefore !== null && summary.issuesAfter !== null && (
                  <> Masalah yang perlu AI: {summary.issuesBefore} → {summary.issuesAfter}.</>
                )}{' '}
                Skor: {summary.scoreBefore} → {summary.scoreAfter}.
              </p>
            </div>
          )}
          {repairError && (
            <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100">
              {repairError}
            </div>
          )}

          {/* Findings */}
          {report.issues.length === 0 ? (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center space-x-3 text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 size={22} className="text-emerald-600 flex-shrink-0" />
              <div>
                <h5 className="font-bold text-sm">Tidak ada temuan</h5>
                <p className="text-[11px] mt-0.5">
                  Struktur, keputusan, perulangan, penamaan, dan lane sesuai aturan bpmn.id.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-neutral-900 dark:text-white text-sm">Temuan ({report.issues.length})</h4>
                {aiFixable > 0 && (
                  <button
                    onClick={handleAiRepair}
                    disabled={repairing}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg font-semibold flex items-center space-x-1.5 shadow-sm active:scale-95 transition-all text-xs"
                  >
                    {repairing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                    <span>{repairing ? 'AI sedang memperbaiki...' : `Perbaiki ${aiFixable} temuan dengan AI`}</span>
                  </button>
                )}
              </div>
              {report.issues.map((issue, idx) => (
                <div key={`${issue.rule}-${issue.elementId}-${idx}`} className={`p-3 rounded-xl border flex items-start space-x-2.5 ${SEVERITY_STYLE[issue.severity]}`}>
                  <SeverityIcon severity={issue.severity} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium leading-relaxed">{issue.message}</p>
                    <p className="mt-1 opacity-80 leading-relaxed">{issue.hint}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] opacity-75">
                      <span className="font-semibold">{FIXER_LABEL[issue.fixableBy]}</span>
                      <a href={issue.docUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline underline-offset-2">
                        {issue.rule}
                        <ExternalLink size={10} />
                      </a>
                      {issue.elementId && <span className="font-mono">{issue.elementId}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* bpmnlint findings, if any */}
          {lint && lint.issues.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-semibold text-neutral-900 dark:text-white text-sm">Temuan bpmnlint pada XML</h4>
              {lint.issues.map((i, idx) => (
                <div key={`${i.rule}-${i.elementId}-${idx}`} className={`p-3 rounded-xl border flex items-start space-x-2.5 ${SEVERITY_STYLE[i.severity]}`}>
                  <SeverityIcon severity={i.severity} />
                  <div>
                    <p className="font-medium">{i.message}</p>
                    <p className="mt-1 text-[10px] font-mono opacity-75">
                      {i.rule} · {i.elementId}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-3.5 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-neutral-800 dark:text-neutral-100 rounded-lg text-xs font-semibold"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
