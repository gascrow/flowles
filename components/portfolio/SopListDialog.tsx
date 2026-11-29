'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, X } from 'lucide-react';

export interface SopListRow {
  sopId: string;
  sop: string;
  /** Step to select when the diagram opens. */
  elementId?: string;
  detail?: React.ReactNode;
  /** Short value on the right, e.g. a deadline. */
  value?: React.ReactNode;
  highlight?: boolean;
}

/**
 * Popup listing the SOPs behind something in the Peta SOP (a hand-off, a repeated step): each row opens
 * that step in its diagram in a new tab. Escape or a click on the backdrop closes it.
 */
export const SopListDialog: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  summary?: React.ReactNode;
  rows: SopListRow[];
  onClose: () => void;
}> = ({ title, subtitle, summary, rows, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[calc(100vh-48px)] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl animate-in fade-in zoom-in-95"
      >
        <div className="px-5 pt-4 pb-3 flex items-start gap-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex-1 min-w-0">
            <div className="text-base font-semibold text-neutral-900 dark:text-white">{title}</div>
            {subtitle && <div className="text-xs text-neutral-500 mt-0.5">{subtitle}</div>}
          </div>
          <button onClick={onClose} aria-label="Tutup" className="h-8 w-8 rounded-full inline-flex items-center justify-center text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X size={15} />
          </button>
        </div>
        {summary && <div className="px-5 pt-3 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{summary}</div>}
        <ul className="flex-1 overflow-y-auto px-3 py-2">
          {rows.map((r, i) => (
            <li key={i}>
              <a
                href={`/tools?id=${encodeURIComponent(r.sopId)}${r.elementId ? `&focus=${encodeURIComponent(r.elementId)}` : ''}`}
                target="_blank"
                rel="noopener"
                title="Buka di diagram (tab baru)"
                className="group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-neutral-900 dark:text-white truncate">{r.sop}</span>
                  {r.detail && <span className="block text-xs text-neutral-500 truncate">{r.detail}</span>}
                </span>
                {r.value && (
                  <span className={`shrink-0 text-xs tabular-nums ${r.highlight ? 'font-semibold text-amber-700 dark:text-amber-300' : 'text-neutral-500'}`}>{r.value}</span>
                )}
                <ExternalLink size={13} className="shrink-0 text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-200" />
              </a>
            </li>
          ))}
        </ul>
        <p className="px-5 py-3 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-neutral-500">Klik sebuah SOP untuk membuka langkahnya di diagram.</p>
      </div>
    </div>,
    document.body
  );
};
