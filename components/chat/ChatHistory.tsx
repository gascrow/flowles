'use client';

import React, { useEffect, useRef, useState } from 'react';
import { History, Loader2, Search, FileText } from 'lucide-react';
import { DiagramRow, listDiagrams } from '@/lib/api/diagrams';
import { relativeTime } from '@/lib/chat/history';

interface Props {
  currentId: string | null;
  disabled?: boolean;
  onOpen: (id: string) => void;
}

/**
 * Riwayat: the user's earlier chats. Each chat belongs to one diagram file, so the list is the user's
 * diagrams (newest first, without trashed or archived ones); opening one restores diagram and chat.
 */
export const ChatHistory: React.FC<Props> = ({ currentId, disabled, onOpen }) => {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<DiagramRow[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError('');
    listDiagrams()
      .then((all) => {
        if (!cancelled) setRows(all.filter((d) => !d.deleted_at && !d.is_archived));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal memuat riwayat.');
      });
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const q = query.trim().toLowerCase();
  const shown = (rows || []).filter((d) => !q || d.title.toLowerCase().includes(q));

  return (
    <div className="relative" ref={boxRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        aria-expanded={open}
        className="disabled:opacity-40 disabled:cursor-not-allowed w-9 h-9 rounded-full border border-neutral-300 dark:border-neutral-700 hover:border-black dark:hover:border-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-white transition-colors"
        title="Riwayat chat"
        aria-label="Riwayat chat"
      >
        <History size={17} strokeWidth={2.1} />
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-30 w-[300px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-lg">
          <div className="px-3 pt-3 pb-2 border-b border-neutral-100 dark:border-neutral-800">
            <p className="text-xs font-semibold text-neutral-900 dark:text-white mb-2">Riwayat chat</p>
            <label className="relative block">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul..."
                aria-label="Cari riwayat chat"
                autoFocus
                className="w-full h-8 pl-7 pr-2 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-neutral-400"
              />
            </label>
          </div>
          <div className="max-h-[320px] overflow-y-auto py-1">
            {error ? (
              <p className="px-3 py-4 text-xs text-red-600 dark:text-red-400">{error}</p>
            ) : rows === null ? (
              <p className="px-3 py-4 text-xs text-neutral-500 flex items-center gap-2">
                <Loader2 size={12} className="animate-spin" /> Memuat riwayat...
              </p>
            ) : shown.length === 0 ? (
              <p className="px-3 py-4 text-xs text-neutral-500 dark:text-neutral-400">
                {q ? `Tidak ada chat berjudul "${query}".` : 'Belum ada chat tersimpan. Diagram yang dibuat AI otomatis masuk ke sini.'}
              </p>
            ) : (
              shown.map((d) => {
                const active = d.id === currentId;
                return (
                  <button
                    key={d.id}
                    onClick={() => {
                      setOpen(false);
                      onOpen(d.id);
                    }}
                    aria-current={active}
                    className={`w-full text-left px-3 py-2 flex items-start gap-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                      active ? 'bg-blue-50 dark:bg-blue-950/40' : ''
                    }`}
                  >
                    <FileText size={13} className="mt-0.5 shrink-0 text-neutral-400" />
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-neutral-900 dark:text-white truncate">{d.title}</span>
                      <span className="block text-[10px] text-neutral-500 dark:text-neutral-400">
                        {relativeTime(d.updated_at)}
                        {d.elements_count ? ` · ${d.elements_count} elemen` : ''}
                        {active ? ' · sedang dibuka' : ''}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
