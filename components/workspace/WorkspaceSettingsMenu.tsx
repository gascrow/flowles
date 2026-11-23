'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { useWorkspaceSettings } from '@/lib/workspace/settings';
import type { ViewMode } from '@/lib/types/process';

/** Gear menu in the editor header: workspace preferences (process log, default view, swimlane). */
export const WorkspaceSettingsMenu: React.FC = () => {
  const { settings, update } = useWorkspaceSettings();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => boxRef.current && !boxRef.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (label: string, hint: string, value: boolean, onChange: (v: boolean) => void, disabled = false) => (
    <label className={`flex items-start gap-3 px-3 py-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      <span className="flex-1 min-w-0">
        <span className="block text-xs text-neutral-900 dark:text-white">{label}</span>
        <span className="block text-[10px] text-neutral-500 leading-snug">{hint}</span>
      </span>
      <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 accent-neutral-900 dark:accent-white" />
    </label>
  );
  const views: Array<[ViewMode, string]> = [
    ['document', 'Docs'],
    ['both', 'Split'],
    ['canvas', 'Canvas'],
  ];

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Pengaturan workspace"
        aria-label="Pengaturan workspace"
        className="w-5 h-5 sm:w-8 sm:h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 transition-colors"
      >
        <Settings size={15} />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xl p-1.5 z-50">
          <p className="px-3 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Pengaturan workspace</p>
          {toggle('Tampilkan log proses', 'Panel di bawah yang mencatat setiap langkah AI. Pintasan: Ctrl+`', settings.showLog, (v) => update({ showLog: v }))}
          {toggle(
            'Buka log otomatis',
            'Log terbuka sendiri saat AI membuat atau mengubah diagram',
            settings.autoOpenLog,
            (v) => update({ autoOpenLog: v }),
            !settings.showLog
          )}
          {toggle('Animasi penggambaran', 'Diagram baru digambar dari start ke end dengan jeda singkat', settings.animateDrawing, (v) => update({ animateDrawing: v }))}
          {toggle('Swimlane bawaan', 'Diagram dibuka dengan lane per jabatan', settings.defaultSwimlane, (v) => update({ defaultSwimlane: v }))}
          <div className="px-3 py-2">
            <span className="block text-xs text-neutral-900 dark:text-white mb-1.5">Tampilan bawaan</span>
            <div className="inline-flex rounded-lg border border-neutral-200 dark:border-neutral-700 p-0.5">
              {views.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ defaultView: id })}
                  aria-pressed={settings.defaultView === id}
                  className={`px-2.5 py-1 rounded-md text-[11px] ${
                    settings.defaultView === id ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900' : 'text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mx-3 mt-1 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <span className="block text-xs text-neutral-900 dark:text-white mb-1">Pintasan keyboard</span>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              {[
                ['Enter', 'Kirim pesan (Shift+Enter: baris baru)'],
                ['Esc', 'Hentikan proses AI yang sedang berjalan'],
                ['Ctrl+S', 'Simpan perubahan manual'],
                ['Ctrl+`', 'Buka atau tutup log proses'],
                ['@', 'Pilih dokumen dari Pustaka Referensi'],
              ].map(([key, what]) => (
                <React.Fragment key={key}>
                  <dt>
                    <kbd className="px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 font-sans text-[10px] text-neutral-700 dark:text-neutral-200">{key}</kbd>
                  </dt>
                  <dd>{what}</dd>
                </React.Fragment>
              ))}
            </dl>
          </div>
          <p className="px-3 pt-2 pb-1.5 text-[10px] text-neutral-400">Disimpan di browser ini.</p>
        </div>
      )}
    </div>
  );
};
