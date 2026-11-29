'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Clock, Library, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { SOPProcessExtraction } from '@/lib/types/process';
import { analyzeApprovals, formatMinutes } from '@/lib/validation/approvals';
import { toIsoDuration } from '@/lib/bpmn/executable';
import type { SlaSuggestion } from '@/lib/references/sla';
import { useSelectedReferences } from '@/lib/references/selection';

export interface SlaSource {
  locator: string;
  title: string;
}

interface Props {
  process: SOPProcessExtraction;
  onSelectElement?: (elementId: string) => void;
  /** Set a deadline on an approval (adds the SLA and a reminder timer). */
  onApplySla?: (elementId: string, duration: string, source?: SlaSource) => void;
  busy?: boolean;
}

/**
 * Approvals and deadlines, computed by code from the diagram: how many approval layers, across which
 * positions, which approvals have no SLA, and the maximum duration of the process. Approvals without a
 * deadline get one from the chosen reference documents (with the quoted article) or from the user.
 */
export const ApprovalSlaCard: React.FC<Props> = ({ process, onSelectElement, onApplySla, busy = false }) => {
  const analysis = useMemo(() => analyzeApprovals(process), [process]);
  const { selected } = useSelectedReferences();
  const [suggestions, setSuggestions] = useState<Record<string, SlaSuggestion>>({});
  const [searched, setSearched] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  // Look for deadlines in the chosen reference documents (no AI call; matched by code).
  const lookup = [...analysis.withoutSla, ...analysis.otherWithoutSla];
  const missingKey = lookup.map((a) => `${a.id}:${a.name}:${a.actor}`).join('|');
  useEffect(() => {
    setSuggestions({});
    setSearched(false);
    if (!lookup.length || !selected.length) return;
    let cancelled = false;
    fetch('/api/sla-suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ steps: lookup.map(({ id, name, actor }) => ({ id, name, actor })), referenceIds: selected }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.suggestions) return;
        setSuggestions(Object.fromEntries((json.suggestions as SlaSuggestion[]).map((s) => [s.elementId, s])));
        setSearched(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey, selected.join(',')]);

  // Shown for every diagram with steps: without approvals it still gives the process time and missing deadlines.
  if (!process.elements.some((e) => /Task$/.test(e.type))) return null;

  /** One step without a deadline: the regulation's deadline (with its quote) or, for approvals, an input. */
  const renderStep = (a: { id: string; name: string; actor: string }, isApproval: boolean) => {
    const s = suggestions[a.id];
    const draft = drafts[a.id] || '';
    const draftValid = Boolean(toIsoDuration(draft));
    return (
      <div key={a.id} className="rounded-lg border border-neutral-100 dark:border-neutral-800 px-2 py-1.5 space-y-1.5">
        <button onClick={() => onSelectElement?.(a.id)} className="w-full text-left flex items-start gap-1.5" title="Pilih di kanvas">
          <AlertTriangle size={12} className={`${isApproval ? 'text-amber-500' : 'text-neutral-400'} mt-0.5 shrink-0`} />
          <span className="min-w-0">
            <span className="block text-xs text-neutral-900 dark:text-white truncate">{a.name}</span>
            {a.actor && <span className="block text-[10px] text-neutral-500">{a.actor}</span>}
          </span>
        </button>
        {s ? (
          <div className="rounded-md bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 px-2 py-1.5 space-y-1">
            <p className="flex items-center gap-1 text-[10px] font-medium text-blue-800 dark:text-blue-200 min-w-0">
              <Library size={11} className="shrink-0" />
              <span className="shrink-0">{s.locator} ·</span>
              <span className="truncate" title={s.source}>
                {s.source}
              </span>
            </p>
            <p className="text-[11px] leading-relaxed text-neutral-700 dark:text-neutral-200">&ldquo;{s.quote}&rdquo;</p>
            {onApplySla && (
              <button
                onClick={() => onApplySla(a.id, s.duration, { locator: s.locator, title: s.source })}
                disabled={busy}
                className="text-[10px] px-2 py-1 rounded-md bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium disabled:opacity-40"
              >
                Pakai SLA {s.duration}
              </button>
            )}
          </div>
        ) : (
          onApplySla && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (draftValid) onApplySla(a.id, draft.trim());
              }}
              className="flex items-center gap-1.5"
            >
              <input
                value={draft}
                onChange={(e) => setDrafts((d) => ({ ...d, [a.id]: e.target.value }))}
                placeholder="mis. 2 hari kerja"
                aria-label={`Batas waktu untuk ${a.name}`}
                className="min-w-0 flex-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-transparent px-2 py-1 text-[11px] outline-none focus:border-neutral-400"
              />
              <button
                type="submit"
                disabled={busy || !draftValid}
                className="text-[10px] px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100 disabled:opacity-40"
              >
                Tetapkan
              </button>
            </form>
          )
        )}
        {!s && searched && selected.length > 0 && (
          <p className="text-[10px] text-neutral-400">Peraturan yang dipilih tidak menyebut batas waktu untuk langkah ini.</p>
        )}
      </div>
    );
  };
  // Other steps are only listed when a chosen regulation gives them a deadline.
  const otherFromRegulation = analysis.otherWithoutSla.filter((a) => suggestions[a.id]);

  const total =
    analysis.maxMinutes === 0 && analysis.maxPathUnknown > 0
      ? 'Belum bisa dihitung'
      : `${analysis.maxPathUnknown ? '≥ ' : ''}${formatMinutes(analysis.maxMinutes)}`;
  const stat = (value: React.ReactNode, label: string, warn = false) => (
    <div className="rounded-lg bg-neutral-50 dark:bg-neutral-800/60 px-2.5 py-2 min-w-0">
      <p className={`text-sm font-semibold tabular-nums ${warn ? 'text-amber-700 dark:text-amber-300' : 'text-neutral-900 dark:text-white'}`}>{value}</p>
      <p className="text-[10px] leading-tight text-neutral-500 dark:text-neutral-400">{label}</p>
    </div>
  );

  return (
    <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-3" aria-label="Persetujuan dan SLA">
      <div className="flex items-center gap-1.5">
        <Clock size={13} className="text-neutral-500" />
        <p className="text-xs font-semibold text-neutral-900 dark:text-white">Persetujuan & SLA</p>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {stat(analysis.layerPath.length, `lapis persetujuan${analysis.layerActors.length ? `, ${analysis.layerActors.length} jabatan` : ''}`)}
        {stat(analysis.withoutSla.length, 'persetujuan tanpa SLA', analysis.withoutSla.length > 0)}
        {stat(total, analysis.maxPathUnknown ? `waktu maksimum (${analysis.maxPathUnknown} langkah tanpa SLA)` : 'waktu maksimum proses', analysis.maxPathUnknown > 0)}
      </div>

      {/* Approval chain on the longest path */}
      {analysis.layerPath.length > 1 && (
        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          {analysis.layerPath.map((a, i) => (
            <React.Fragment key={a.id}>
              {i > 0 && <ChevronRight size={11} className="text-neutral-400" />}
              <button
                onClick={() => onSelectElement?.(a.id)}
                title={`${a.name}${a.sla ? ` · SLA ${a.sla}` : ' · tanpa SLA'}`}
                className={`px-1.5 py-0.5 rounded border ${
                  a.sla ? 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200' : 'border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                }`}
              >
                {a.actor || a.name}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {analysis.approvals.length === 0 ? (
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
          Diagram ini tidak punya langkah persetujuan. Waktu maksimum dihitung dari batas waktu langkah kerjanya.
        </p>
      ) : analysis.withoutSla.length === 0 ? (
        <p className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 size={12} /> Semua persetujuan punya batas waktu dan pengingat.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Persetujuan tanpa batas waktu bisa menunggu tanpa kepastian. Tetapkan SLA: Flowles menambahkan timer yang mengirim pengingat bila batas waktu terlewati, dan mencatatnya di SOP.
            {!selected.length && ' Pilih peraturan di Pustaka Referensi (@ di chat) agar batas waktunya dicari dari peraturan.'}
          </p>
          {analysis.withoutSla.map((a) => renderStep(a, true))}
        </div>
      )}

      {otherFromRegulation.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Batas waktu langkah lain yang disebut peraturan:</p>
          {otherFromRegulation.map((a) => renderStep(a, false))}
        </div>
      )}
    </section>
  );
};
