'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, ShieldCheck, Wand2, ExternalLink, CheckCircle2, AlertCircle, AlertTriangle, Info, Check } from 'lucide-react';
import type { SOPProcessExtraction } from '@/lib/types/process';
import { prepareProcess } from '@/lib/bpmn/executable';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import { analyzeProcess, type QualityIssue } from '@/lib/validation/quality';
import { quickFixFor, renameElement, RENAME_RULES } from '@/lib/validation/quickFix';
import { AiWorking } from '@/components/ui/AiWorking';

export interface InspectMarks {
  errors: string[];
  warnings: string[];
  focus: string | null;
}

interface Props {
  process: SOPProcessExtraction;
  onClose: () => void;
  /** Findings shown on the canvas; null clears them. */
  onMarks: (marks: InspectMarks | null) => void;
  /** Apply a standard fix (no AI): the new process and what was done. */
  onApplyFix: (next: SOPProcessExtraction, label: string) => void;
  /** Ask the AI to fix these findings (one targeted request). */
  onAiFix: (issues: QualityIssue[]) => void;
  /** Open the before/after view of the latest change. */
  onCompareLast?: () => void;
  /** The AI is working; label/detail come from the live log. */
  aiBusy: boolean;
  aiLabel?: string;
  aiDetail?: string;
  /** The last request failed before or at the model: shown instead of a result. */
  aiError?: string;
}

// Findings about SOP sentences have no element: the sentence tells them apart.
const key = (i: QualityIssue) => `${i.rule}|${i.elementId || ''}|${i.elementId ? '' : i.sentence || i.message}`;

function SeverityIcon({ severity }: { severity: QualityIssue['severity'] }) {
  if (severity === 'error') return <AlertCircle size={13} className="text-rose-600 shrink-0 mt-0.5" />;
  if (severity === 'warning') return <AlertTriangle size={13} className="text-amber-600 shrink-0 mt-0.5" />;
  return <Info size={13} className="text-sky-600 shrink-0 mt-0.5" />;
}

/**
 * Quality check beside the canvas: every finding is outlined on the diagram (click to focus it), with
 * the standard it breaks and how to fix it. Mechanical fixes apply instantly without the AI; findings
 * that need understanding go to the AI in one targeted request, or to the user (rename inline).
 */
export const QualityPanel: React.FC<Props> = ({ process, onClose, onMarks, onApplyFix, onAiFix, onCompareLast, aiBusy, aiLabel, aiDetail, aiError }) => {
  const [lastFix, setLastFix] = useState<string | null>(null);
  const applyFix = (next: SOPProcessExtraction, label: string) => {
    onApplyFix(next, label);
    setLastFix(label);
  };
  const prepared = useMemo(() => prepareProcess(process), [process]);
  const report = useMemo(() => analyzeProcess(prepared), [prepared]);
  const [focus, setFocus] = useState<string | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [lint, setLint] = useState<{ errors: number; warnings: number } | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const beforeAi = useRef<Set<string> | null>(null);
  const scoreBeforeAi = useRef<number | null>(null);

  // Outline every finding on the canvas; the focused one stands out.
  const elementIssues = report.issues.filter((i) => i.elementId);
  useEffect(() => {
    onMarks({
      errors: elementIssues.filter((i) => i.severity === 'error').map((i) => i.elementId!),
      warnings: elementIssues.filter((i) => i.severity !== 'error').map((i) => i.elementId!),
      focus,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, focus]);
  useEffect(() => () => onMarks(null), [onMarks]);

  useEffect(() => {
    let cancelled = false;
    setLint(null);
    fetch('/api/lint-bpmn', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ xml: generateBpmnXml(process) }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => !cancelled && j && setLint({ errors: j.errors, warnings: j.warnings }))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [process]);

  // After an AI fix: which findings are gone and which remain.
  useEffect(() => {
    if (aiBusy || !beforeAi.current) return;
    const before = beforeAi.current;
    const scoreBefore = scoreBeforeAi.current;
    beforeAi.current = null;
    scoreBeforeAi.current = null;
    const now = new Set(report.issues.map(key));
    const solved = Array.from(before).filter((k) => !now.has(k)).length;
    const left = Array.from(before).filter((k) => now.has(k)).length;
    if (aiError) {
      setAiResult(`Perbaikan gagal: ${aiError}`);
      return;
    }
    // Solved findings can hide new ones the change created (an added step left unconnected): say so.
    const worse = scoreBefore !== null && report.score < scoreBefore;
    const drop = worse ? ` Skor turun dari ${scoreBefore} ke ${report.score} karena perubahan ini menimbulkan temuan baru. Batalkan dengan Undo di chat bila hasilnya tidak sesuai.` : '';
    setAiResult(
      (solved === 0
        ? 'Model tidak berhasil memperbaiki temuan yang dikirim. Coba lagi, atau perbaiki manual dengan saran di bawah.'
        : `${solved} temuan teratasi${left ? `, ${left} masih tersisa` : ''}. Perubahannya disorot di diagram dan tercatat di chat.`) + drop
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiBusy, report]);

  const withFix = report.issues.map((issue) => ({ issue, fix: quickFixFor(prepared, issue) }));
  const quick = withFix.filter((x) => x.fix && x.issue.fixableBy !== 'auto');
  const forAi = withFix.filter((x) => !x.fix && x.issue.fixableBy !== 'user');
  const forUser = withFix.filter((x) => !x.fix && x.issue.fixableBy === 'user');

  const applyAllQuick = () => {
    let next = prepared;
    const done: string[] = [];
    for (const { issue } of quick) {
      // A previous fix may already have solved this finding (e.g. both sides of one link).
      if (!analyzeProcess(next).issues.some((i) => key(i) === key(issue))) continue;
      const fix = quickFixFor(next, issue);
      if (fix) {
        next = fix.apply(next);
        done.push(fix.label);
      }
    }
    if (done.length) applyFix(next, `${done.length} perbaikan standar: ${done.join('; ')}`);
  };
  const runAi = (issues: QualityIssue[]) => {
    beforeAi.current = new Set(issues.map(key));
    scoreBeforeAi.current = report.score;
    setAiResult(null);
    onAiFix(issues);
  };

  const row = (issue: QualityIssue, action: React.ReactNode) => {
    const k = key(issue);
    const focused = focus === issue.elementId && issue.elementId;
    return (
      <div key={k} className={`rounded-lg border px-2.5 py-2 space-y-1.5 ${focused ? 'border-neutral-900 dark:border-white' : 'border-neutral-200 dark:border-neutral-700'}`}>
        <button onClick={() => issue.elementId && setFocus(issue.elementId)} className="w-full text-left flex items-start gap-1.5" title={issue.elementId ? 'Tunjukkan di diagram' : undefined}>
          <SeverityIcon severity={issue.severity} />
          <span className="min-w-0 space-y-0.5">
            <span className="block text-xs text-neutral-900 dark:text-neutral-100">{issue.message}</span>
            <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">
              Standar: {issue.hint}{' '}
              <a href={issue.docUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-0.5 underline underline-offset-2">
                bpmn.id <ExternalLink size={9} />
              </a>
            </span>
          </span>
        </button>
        {action && <div className="pl-5">{action}</div>}
      </div>
    );
  };

  const btn = 'text-[10px] px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-40';

  return (
    <aside className="fixed z-40 right-3 top-[58px] bottom-12 w-[min(420px,calc(100vw-24px))] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl status-enter" aria-label="Kualitas BPMN">
      <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-3">
        <span className={`text-2xl font-semibold tabular-nums ${report.score >= 90 ? 'text-emerald-600' : report.score >= 70 ? 'text-amber-600' : 'text-rose-600'}`}>{report.score}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
            <ShieldCheck size={14} /> Kualitas BPMN
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
            {report.errors} galat · {report.warnings} peringatan · {report.infos} saran
            {lint && ` · bpmnlint ${lint.errors} galat`}
          </p>
        </div>
        <button onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 text-xs">
        {aiBusy && <AiWorking label={aiLabel || 'AI memperbaiki temuan'} detail={aiDetail} />}
        {aiResult && !aiBusy && <p className="rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-3 py-2 text-[11px] text-neutral-700 dark:text-neutral-200 status-enter">{aiResult}</p>}
        {lastFix && !aiBusy && (
          <div className="flex items-start gap-2 rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-3 py-2 text-[11px] text-neutral-700 dark:text-neutral-200 status-enter">
            <CheckCircle2 size={13} className="text-emerald-600 mt-px shrink-0" />
            <span className="min-w-0 flex-1">Diterapkan: {lastFix}</span>
            {onCompareLast && (
              <button onClick={onCompareLast} className="shrink-0 text-[10px] px-2 py-0.5 rounded-md border border-neutral-300 dark:border-neutral-600">
                Bandingkan
              </button>
            )}
          </div>
        )}

        {report.issues.length === 0 && (
          <p className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2.5 text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 size={15} /> Tidak ada temuan. Struktur, keputusan, penamaan, dan lane sesuai aturan bpmn.id.
          </p>
        )}

        {quick.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-neutral-900 dark:text-white">Perbaikan standar ({quick.length})</p>
              <button onClick={applyAllQuick} disabled={aiBusy} className="text-[10px] px-2 py-1 rounded-md bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium disabled:opacity-40">
                Terapkan semua
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">Instan, tanpa AI: perubahan kecil yang mengikuti konvensi bpmn.id.</p>
            {quick.map(({ issue, fix }) =>
              row(
                issue,
                <button onClick={() => applyFix(fix!.apply(prepared), fix!.label)} disabled={aiBusy} className={`${btn} inline-flex items-center gap-1`}>
                  <Check size={11} /> {fix!.label}
                </button>
              )
            )}
          </section>
        )}

        {forAi.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-neutral-900 dark:text-white">Perlu pemahaman proses ({forAi.length})</p>
              <button onClick={() => runAi(forAi.map((x) => x.issue))} disabled={aiBusy} className="text-[10px] px-2 py-1 rounded-md bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium inline-flex items-center gap-1 disabled:opacity-40">
                <Wand2 size={11} /> Perbaiki {forAi.length} dengan AI
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">AI memperbaiki hanya temuan ini dalam satu permintaan. Hasilnya disorot di diagram dan bisa di-undo dari chat.</p>
            {forAi.map(({ issue }) =>
              row(
                issue,
                <div className="flex flex-wrap items-center gap-1.5">
                  <button onClick={() => runAi([issue])} disabled={aiBusy} className={btn}>
                    Perbaiki dengan AI
                  </button>
                  {RENAME_RULES.has(issue.rule) && issue.elementId && <RenameField issue={issue} value={names[key(issue)] || ''} onChange={(v) => setNames((n) => ({ ...n, [key(issue)]: v }))} onSave={(v) => applyFix(renameElement(prepared, issue.elementId!, v), `nama diubah menjadi "${v}"`)} disabled={aiBusy} />}
                </div>
              )
            )}
          </section>
        )}

        {forUser.length > 0 && (
          <section className="space-y-2">
            <p className="font-semibold text-neutral-900 dark:text-white">Perlu keputusan Anda ({forUser.length})</p>
            <p className="text-[11px] text-neutral-500">Hal ini bergantung pada isi SOP atau organisasi Anda, jadi tidak diubah otomatis.</p>
            {forUser.map(({ issue }) =>
              row(
                issue,
                RENAME_RULES.has(issue.rule) && issue.elementId ? (
                  <RenameField issue={issue} value={names[key(issue)] || ''} onChange={(v) => setNames((n) => ({ ...n, [key(issue)]: v }))} onSave={(v) => applyFix(renameElement(prepared, issue.elementId!, v), `nama diubah menjadi "${v}"`)} disabled={aiBusy} />
                ) : null
              )
            )}
          </section>
        )}
      </div>
    </aside>
  );
};

const RenameField: React.FC<{ issue: QualityIssue; value: string; onChange: (v: string) => void; onSave: (v: string) => void; disabled?: boolean }> = ({ value, onChange, onSave, disabled }) => (
  <form
    onSubmit={(e) => {
      e.preventDefault();
      if (value.trim()) onSave(value.trim());
    }}
    className="inline-flex items-center gap-1"
  >
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Nama baru" className="w-36 rounded-md border border-neutral-200 dark:border-neutral-700 bg-transparent px-2 py-1 text-[11px] outline-none focus:border-neutral-400" />
    <button type="submit" disabled={disabled || !value.trim()} className="text-[10px] px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 disabled:opacity-40">
      Ganti
    </button>
  </form>
);
