'use client';

import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useWorkspaceSettings } from '@/lib/workspace/settings';
import type { ViewMode } from '@/lib/types/process';

/**
 * Workspace preferences (process log, drawing animation, writing suggestions, default view, swimlane,
 * shortcuts). Shown inside the account menu of the editor header.
 */
export const WorkspaceSettingsPanel: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { settings, update } = useWorkspaceSettings();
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
    <div className="p-1.5">
      <div className="flex items-center gap-1 px-1.5 pt-1 pb-1">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Kembali" className="p-1 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <ChevronLeft size={14} />
          </button>
        )}
        <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Pengaturan workspace</p>
      </div>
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
        <span className="block text-xs text-neutral-900 dark:text-white">Saran langkah saat menulis SOP</span>
        <span className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-1.5">Saran pola dibuat tanpa AI dan tidak memakai token.</span>
        <div className="inline-flex rounded-lg border border-neutral-200 dark:border-neutral-700 p-0.5">
          {(
            [
              ['pattern', 'Tanpa AI'],
              ['manual', 'AI saat diminta'],
              ['auto', 'AI otomatis'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => update({ writingAi: id })}
              aria-pressed={settings.writingAi === id}
              className={`px-2.5 py-1 rounded-md text-[11px] ${
                settings.writingAi === id ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900' : 'text-neutral-600 dark:text-neutral-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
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
  );
};
