'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Scale, X, AlertCircle, AlertTriangle, CheckCircle2, ChevronDown } from 'lucide-react';
import { checkCompliance, type OrgRule } from '@/lib/validation/compliance';
import type { SOPProcessExtraction } from '@/lib/types/process';
import type { InspectMarks } from '@/components/canvas/QualityPanel';

interface Props {
  process: SOPProcessExtraction;
  onClose: () => void;
  onMarks: (marks: InspectMarks | null) => void;
  /** Send a fix to the chat as a change proposal (applied only after confirmation). */
  onPropose: (userText: string, instruction: string) => void;
}

/**
 * Kepatuhan: internal-control check of the SOP (SPIP separation of functions, no path without approval,
 * approvals that can reject and have a deadline) plus the organisation's own rules from the admin.
 * Findings are outlined on the canvas; each fix goes to the chat as a proposal to confirm.
 */
export const CompliancePanel: React.FC<Props> = ({ process, onClose, onMarks, onPropose }) => {
  const [rules, setRules] = useState<OrgRule[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [showPassed, setShowPassed] = useState(false);

  useEffect(() => {
    fetch('/api/compliance-rules', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { rules: [] }))
      .then((j) => setRules(Array.isArray(j.rules) ? j.rules : []))
      .catch(() => setRules([]));
  }, []);

  const report = useMemo(() => checkCompliance(process, rules), [process, rules]);

  useEffect(() => {
    const errors = Array.from(new Set(report.findings.filter((f) => f.severity === 'error').flatMap((f) => f.elementIds)));
    const warnings = Array.from(new Set(report.findings.filter((f) => f.severity === 'warning').flatMap((f) => f.elementIds))).filter((id) => !errors.includes(id));
    onMarks({ errors, warnings, focus });
  }, [report, focus, onMarks]);
  useEffect(() => () => onMarks(null), [onMarks]);

  const ok = report.errors === 0 && report.warnings === 0;

  return (
    <aside className="fixed z-40 right-3 top-[58px] bottom-12 w-[min(420px,calc(100vw-24px))] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl status-enter" aria-label="Kepatuhan">
      <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-3">
        <Scale size={16} className="text-neutral-700 dark:text-neutral-200" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">Kepatuhan pengendalian intern</p>
          <p className={`text-[11px] tabular-nums ${report.errors ? 'text-rose-600' : report.warnings ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'}`}>
            {ok ? 'Semua aturan terpenuhi' : `${report.errors} pelanggaran · ${report.warnings} peringatan`} · {report.checked} aturan diperiksa
            {rules.length ? ` (${rules.length} aturan organisasi)` : ''}
          </p>
        </div>
        <button onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
        {report.findings.map((f, i) => {
          const focused = Boolean(focus && f.elementIds.includes(focus));
          return (
            <div key={`${f.ruleId}-${i}`} className={`rounded-lg border px-2.5 py-2 space-y-1.5 ${focused ? 'border-neutral-900 dark:border-white' : 'border-neutral-200 dark:border-neutral-700'}`}>
              <button onClick={() => f.elementIds[0] && setFocus(f.elementIds[0])} className="w-full text-left flex items-start gap-1.5" title={f.elementIds.length ? 'Tunjukkan di diagram' : undefined}>
                {f.severity === 'error' ? <AlertCircle size={13} className="text-rose-600 shrink-0 mt-0.5" /> : <AlertTriangle size={13} className="text-amber-600 shrink-0 mt-0.5" />}
                <span className="min-w-0 space-y-0.5">
                  <span className="block font-medium text-neutral-900 dark:text-neutral-100">{f.title}</span>
                  <span className="block text-neutral-700 dark:text-neutral-200">{f.message}</span>
                  <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">
                    Dasar: {f.basis}
                  </span>
                </span>
              </button>
              {f.instruction && (
                <div className="pl-5">
                  <button
                    onClick={() => onPropose(`Perbaiki temuan kepatuhan: ${f.title}. ${f.message}`, f.instruction!)}
                    className="text-[10px] px-2 py-1 rounded-md bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium"
                  >
                    Usulkan perbaikan
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {ok && (
          <p className="flex items-start gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-2 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> Pengaju dan penyetuju terpisah, setiap jalur melewati persetujuan, dan setiap persetujuan bisa menolak serta punya batas waktu.
          </p>
        )}

        {report.passed.length > 0 && (
          <div>
            <button onClick={() => setShowPassed((v) => !v)} className="flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-white">
              <ChevronDown size={12} className={showPassed ? 'rotate-180' : ''} /> {report.passed.length} aturan terpenuhi
            </button>
            {showPassed && (
              <ul className="mt-1.5 space-y-1">
                {report.passed.map((p) => (
                  <li key={p} className="flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-300">
                    <CheckCircle2 size={11} className="text-emerald-600 shrink-0" /> {p}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <p className="text-[10px] text-neutral-400 leading-relaxed">
          Dihitung dari alur dan jabatan di diagram, tanpa AI. Prinsip bawaan berdasar PP 60/2008 (SPIP) dan UU 25/2009. Aturan tambahan Anda diatur di Dashboard &gt; Pustaka Referensi &gt; Aturan kepatuhan, masing-masing merujuk dokumen di Pustaka. Diagram baru berubah setelah usulan dikonfirmasi di chat.
        </p>
      </div>
    </aside>
  );
};
