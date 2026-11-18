'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Menu as MenuIcon, Plus, MoreHorizontal, Upload, Loader2 } from 'lucide-react';
import { useWorkspace } from './WorkspaceContext';
import { useUserNav } from './UserNavContext';
import { useToast } from '@/components/ui/Toast';

const TAB_LABELS: Record<string, string> = {
  recents: 'Recents',
  drafts: 'Drafts',
  resources: 'Resources',
  trash: 'Trash',
};

const ACCEPT = '.txt,.md,.sop';

export const UserTopbar: React.FC = () => {
  const { activeTab, addProcess, setActiveTab } = useWorkspace();
  const { toggleMobileSidebar } = useUserNav();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const openPicker = () => {
    setIsMoreOpen(false);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;

    setIsImporting(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload-sop', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Gagal mengimpor file.');

      const content: string = data.content || '';
      const title = file.name.replace(/\.[^.]+$/, '');
      const created = addProcess({
        title,
        description: content.slice(0, 140).replace(/\s+/g, ' '),
        content,
        elementsCount: 0,
        status: 'draft',
        isStarred: false,
        category: 'Dokumen SOP',
      });
      if (!created) throw new Error('Tim aktif belum siap. Coba lagi.');

      setActiveTab('drafts');
      toast.success('Dokumen SOP diimpor', `"${file.name}" tersimpan di Drafts.`);
    } catch (err) {
      toast.error('Impor gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <header className="h-14 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between px-4 sm:px-6 select-none z-20 transition-colors">
      {/* Left: current section only */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleMobileSidebar}
          className="md:hidden p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
          title="Buka Menu"
        >
          <MenuIcon size={18} />
        </button>
        <h1 className="text-sm font-semibold text-neutral-900 dark:text-white">
          {TAB_LABELS[activeTab] || 'Recents'}
        </h1>
      </div>

      {/* Right: create + more */}
      <div className="flex items-center gap-2">
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 transition shadow-2xs"
        >
          <Plus size={14} />
          <span>Buat File</span>
        </Link>

        <div className="relative">
          <button
            onClick={() => setIsMoreOpen(!isMoreOpen)}
            disabled={isImporting}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 transition disabled:opacity-60"
            title="Lainnya"
          >
            {isImporting ? <Loader2 size={15} className="animate-spin" /> : <MoreHorizontal size={16} />}
          </button>

          {isMoreOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsMoreOpen(false)} />
              <div className="absolute right-0 top-full mt-1.5 w-60 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-50 text-xs animate-in fade-in zoom-in-95">
                <button
                  onClick={openPicker}
                  className="w-full flex items-start gap-2.5 px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                >
                  <Upload size={15} className="mt-0.5 text-neutral-700 dark:text-neutral-200" />
                  <span>
                    <span className="block font-medium text-neutral-900 dark:text-white">Import file / dokumen SOP</span>
                    <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">.txt, .md, .sop — maks. 1 MB</span>
                  </span>
                </button>
              </div>
            </>
          )}
        </div>

        <input ref={fileInputRef} type="file" accept={ACCEPT} className="hidden" onChange={handleFileSelected} />
      </div>
    </header>
  );
};
