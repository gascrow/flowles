'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, Wrench } from 'lucide-react';
import { confirmAction } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import type { Conflict } from '@/lib/portfolio/portfolio';
import { slaText } from '@/lib/portfolio/portfolio';
import { getDiagram, updateDiagram } from '@/lib/api/diagrams';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import { harmonizeSla } from '@/lib/validation/approvals';

/** "PT2H" → "2 jam" for the SLA field, which takes the readable form. */
const readable = (iso: string | null) => (iso ? slaText(iso) : '');

/**
 * One deadline conflict: the deadlines side by side (the one most SOPs use marked as the reference), a
 * link to each step in its diagram, and "Samakan" to set the chosen deadline in every SOP at once.
 */
export const ConflictItem: React.FC<{ conflict: Conflict; onChanged: (sopIds: string[]) => void }> = ({ conflict, onChanged }) => {
  const options = useMemo(() => {
    const count = new Map<string, { iso: string | null; n: number }>();
    for (const e of conflict.entries) {
      const k = slaText(e.sla);
      count.set(k, { iso: e.sla, n: (count.get(k)?.n || 0) + 1 });
    }
    return Array.from(count.entries())
      .map(([label, v]) => ({ label, iso: v.iso, n: v.n }))
      .filter((o) => o.iso)
      .sort((a, b) => b.n - a.n);
  }, [conflict]);
  const common = options.length && options[0].n > (options[1]?.n ?? 0) ? options[0].label : null;
  const [target, setTarget] = useState(options[0]?.label ?? '');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const toast = useToast();
  const popRef = useRef<HTMLDivElement>(null);
  const chosen = options.find((o) => o.label === target);
  const toChange = conflict.entries.filter((e) => slaText(e.sla) !== target);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => popRef.current && !popRef.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const apply = async () => {
    if (!chosen || !toChange.length) return;
    setOpen(false);
    const ok = await confirmAction({
      title: `Samakan batas waktu menjadi ${chosen.label}?`,
      message: (
        <>
          Langkah &ldquo;{conflict.step}&rdquo; oleh {conflict.actor} diubah di {toChange.length} SOP. Bentuk diagram tidak berubah, dan perubahannya dicatat di teks SOP
          masing-masing.
        </>
      ),
      items: toChange.map((e) => `${e.sop}: ${slaText(e.sla)} → ${chosen.label}`),
      confirmLabel: `Samakan di ${toChange.length} SOP`,
    });
    if (!ok) return;
    setBusy(true);
    const changed: string[] = [];
    const failed: string[] = [];
    for (const e of toChange) {
      try {
        const d = await getDiagram(e.sopId);
        if (!d.process) throw new Error('Diagram kosong.');
        const line = `Batas waktu: Langkah "${e.step}" oleh ${conflict.actor} diseragamkan dari ${slaText(e.sla)} menjadi ${chosen.label}, mengikuti SOP lain (Peta SOP).`;
        const next = harmonizeSla({ ...d.process, sopNarrative: d.process.sopNarrative || d.content || '' }, e.elementId, readable(chosen.iso), line);
        if (!next) throw new Error('Langkah tidak ditemukan.');
        await updateDiagram(e.sopId, { process: next, xml: generateBpmnXml(next, { isSwimlane: true }), content: next.sopNarrative || d.content || null });
        changed.push(e.sopId);
      } catch {
        failed.push(e.sop);
      }
    }
    setBusy(false);
    if (failed.length) toast.error(`${failed.length} SOP gagal diperbarui`, `${failed.join(', ')}. Buka diagramnya untuk mengubah manual.`);
    if (changed.length) {
      setDone(true);
      toast.success('Batas waktu disamakan', `${changed.length} SOP kini memakai ${chosen.label} untuk "${conflict.step}".`);
      onChanged(changed);
    }
  };

  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 px-3.5 py-3 space-y-2">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm text-neutral-900 dark:text-neutral-100">
            <b>{conflict.actor}</b> · &ldquo;{conflict.step}&rdquo;
          </p>
          <p className="text-xs text-neutral-500">
            {common ? `Kebanyakan memakai ${common}` : `Terbagi rata: ${options.map((o) => o.label).join(' / ')}`}
          </p>
        </div>
        {done ? (
          <span className="shrink-0 inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 size={13} /> Disamakan
          </span>
        ) : (
          <div ref={popRef} className="relative shrink-0">
            <button
              onClick={() => setOpen((v) => !v)}
              disabled={busy}
              aria-label="Perbaiki konflik batas waktu"
              aria-expanded={open}
              title="Perbaiki: samakan batas waktu"
              className="h-8 w-8 rounded-full border border-neutral-200 dark:border-neutral-700 inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Wrench size={14} />}
            </button>
            {open && (
              <div className="absolute right-0 top-full mt-1.5 z-30 w-64 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-xl p-3 space-y-2.5">
                <p className="text-xs font-semibold text-neutral-900 dark:text-white">Samakan batas waktu menjadi</p>
                <div className="space-y-1">
                  {options.map((o) => (
                    <label key={o.label} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800">
                      <input type="radio" name={`sla-${conflict.actor}-${conflict.step}`} checked={target === o.label} onChange={() => setTarget(o.label)} className="accent-neutral-900 dark:accent-white" />
                      <span className="flex-1 tabular-nums text-neutral-900 dark:text-white">{o.label}</span>
                      <span className="text-xs text-neutral-500">{o.n} SOP</span>
                    </label>
                  ))}
                </div>
                <button
                  onClick={apply}
                  disabled={!toChange.length}
                  className="w-full h-8 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold disabled:opacity-40"
                >
                  Samakan di {toChange.length} SOP
                </button>
                <p className="text-[11px] leading-snug text-neutral-500">Atau klik baris SOP untuk mengubahnya manual di diagram.</p>
              </div>
            )}
          </div>
        )}
      </div>
      <ul className="space-y-0.5">
        {conflict.entries.map((e, j) => {
          const differs = common !== null && slaText(e.sla) !== common;
          return (
            <li key={j}>
              <a
                href={`/tools?id=${encodeURIComponent(e.sopId)}&focus=${encodeURIComponent(e.elementId)}`}
                target="_blank"
                rel="noopener"
                title="Buka langkah ini di diagram (tab baru)"
                className="group flex items-center gap-2 rounded-lg px-2 py-1 -mx-2 text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                <span className={`tabular-nums w-20 shrink-0 ${differs ? 'font-semibold text-amber-700 dark:text-amber-300' : 'text-neutral-500'}`}>{slaText(e.sla)}</span>
                <span className="truncate flex-1 min-w-0">{e.sop}</span>
                {differs && <span className="shrink-0 w-1.5 h-1.5 rounded-full bg-amber-500" title="Berbeda dari kebanyakan SOP" />}
                <ExternalLink size={12} className="shrink-0 text-neutral-400 opacity-0 group-hover:opacity-100" />
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
