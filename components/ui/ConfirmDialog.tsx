'use client';

import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, HelpCircle } from 'lucide-react';

/**
 * Flowles confirmation dialog in place of the browser's confirm(): same surfaces, type and rounded
 * buttons as the rest of the app. Call `await confirmAction({...})` anywhere; <ConfirmHost /> (mounted
 * once in the root layout) shows it. Escape or a click on the backdrop cancels; Enter confirms.
 */
export interface ConfirmOptions {
  title: string;
  message?: React.ReactNode;
  /** Short lines listed under the message, e.g. what will change. */
  items?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for actions that delete or cannot be undone. */
  danger?: boolean;
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let pending: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  // A host that never mounted (e.g. a page without the root layout) falls back to the browser dialog.
  if (typeof window === 'undefined' || !hostMounted) return Promise.resolve(typeof window !== 'undefined' && window.confirm(options.title));
  pending?.resolve(false);
  return new Promise((resolve) => {
    pending = { ...options, resolve };
    emit();
  });
}

let hostMounted = false;

function settle(ok: boolean) {
  const p = pending;
  pending = null;
  emit();
  p?.resolve(ok);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const ConfirmHost: React.FC = () => {
  const current = useSyncExternalStore(subscribe, () => pending, () => null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    hostMounted = true;
    return () => {
      hostMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') settle(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current]);

  if (!current) return null;
  const Icon = current.danger ? AlertTriangle : HelpCircle;
  return createPortal(
    <div className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => settle(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl animate-in fade-in zoom-in-95"
      >
        <div className="px-5 pt-5 pb-4 flex gap-3">
          <span
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
              current.danger ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
            }`}
          >
            <Icon size={17} />
          </span>
          <div className="min-w-0 space-y-1.5">
            <p id="confirm-title" className="text-base font-semibold text-neutral-900 dark:text-white">
              {current.title}
            </p>
            {current.message && <div className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{current.message}</div>}
            {current.items && current.items.length > 0 && (
              <ul className="mt-2 max-h-48 overflow-y-auto rounded-xl bg-neutral-50 dark:bg-neutral-800/60 px-3 py-2 space-y-1 text-xs text-neutral-700 dark:text-neutral-300">
                {current.items.map((it, i) => (
                  <li key={i} className="leading-snug">
                    {it}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="px-5 py-3.5 border-t border-neutral-100 dark:border-neutral-800 flex justify-end gap-2">
          <button
            onClick={() => settle(false)}
            className="h-9 px-4 rounded-full border border-neutral-200 dark:border-neutral-700 text-sm font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800"
          >
            {current.cancelLabel || 'Batal'}
          </button>
          <button
            ref={confirmRef}
            onClick={() => settle(true)}
            className={`h-9 px-4 rounded-full text-sm font-semibold text-white ${
              current.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-neutral-900 dark:bg-white dark:text-neutral-900 hover:opacity-90'
            }`}
          >
            {current.confirmLabel || 'Lanjutkan'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
