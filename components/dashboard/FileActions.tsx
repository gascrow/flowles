'use client';

import React, { createContext, useContext, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, X, ArrowRight, Loader2 } from 'lucide-react';
import { useWorkspace, ProcessItem } from './WorkspaceContext';
import { useToast } from '@/components/ui/Toast';

export const BUILTIN_PRESETS = [
  { id: 'b1', title: 'Persetujuan Pengadaan', prompt: 'Alur persetujuan pengadaan barang dengan 3 level approval' },
  { id: 'b2', title: 'Komplain Pelanggan', prompt: 'Penanganan komplain pelanggan e-commerce via customer service' },
  { id: 'b3', title: 'Audit Internal', prompt: 'Prosedur audit internal kepatuhan data ISO 27001' },
  { id: 'b4', title: 'Onboarding Karyawan', prompt: 'Alur onboarding karyawan baru & setup perangkat IT' },
];

const ACCEPT = '.txt,.md,.sop';

interface FileActionsContextType {
  newBlankFile: () => void;
  importSop: () => void;
  openAiDialog: (prompt?: string) => void;
  openFile: (item: ProcessItem) => void;
  isImporting: boolean;
}

const FileActionsContext = createContext<FileActionsContextType | undefined>(undefined);

export const FileActionsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const toast = useToast();
  const { addProcess, touchProcess, activeView, setActiveView } = useWorkspace();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');

  const currentFolderId = activeView.startsWith('folder:') ? activeView.slice(7) : null;

  const goToEditor = (text?: string, title?: string) => {
    try {
      if (text) sessionStorage.setItem('flowles_initial_prompt', text);
      if (title) sessionStorage.setItem('flowles_initial_title', title);
    } catch {
      // ignore
    }
    router.push('/tools');
  };

  const newBlankFile = () => {
    const created = addProcess({
      title: 'Untitled File',
      description: '',
      elementsCount: 0,
      status: 'draft',
      isStarred: false,
      category: 'Diagram BPMN',
      folderId: currentFolderId,
    });
    if (!created) {
      toast.error('Gagal membuat file', 'Tim aktif belum siap. Coba lagi.');
      return;
    }
    toast.success('File baru dibuat', 'Membuka editor BPMN...');
    goToEditor(undefined, created.title);
  };

  const openFile = (item: ProcessItem) => {
    touchProcess(item.id);
    goToEditor(item.content, item.title);
  };

  const openAiDialog = (prompt = '') => {
    setAiPrompt(prompt);
    setAiOpen(true);
  };

  const submitAi = (e: React.FormEvent) => {
    e.preventDefault();
    const text = aiPrompt.trim();
    if (!text) {
      toast.error('Prompt kosong', 'Deskripsikan proses yang ingin dibuat.');
      return;
    }
    const title = text.length > 60 ? `${text.slice(0, 57)}...` : text;
    const created = addProcess({
      title,
      description: text,
      content: text,
      elementsCount: 0,
      status: 'draft',
      isStarred: false,
      category: 'AI Diagram',
      folderId: currentFolderId,
    });
    if (!created) {
      toast.error('Gagal membuat file', 'Tim aktif belum siap. Coba lagi.');
      return;
    }
    setAiOpen(false);
    toast.success('Membuat diagram dengan AI', `"${title}"`);
    goToEditor(text, title);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsImporting(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload-sop', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Gagal mengimpor file.');
      const content: string = data.content || '';
      const created = addProcess({
        title: file.name.replace(/\.[^.]+$/, ''),
        description: content.slice(0, 140).replace(/\s+/g, ' '),
        content,
        elementsCount: 0,
        status: 'draft',
        isStarred: false,
        category: 'Dokumen SOP',
        folderId: currentFolderId,
      });
      if (!created) throw new Error('Tim aktif belum siap. Coba lagi.');
      if (!currentFolderId) setActiveView('all');
      toast.success('Dokumen SOP diimpor', `"${file.name}" berhasil ditambahkan.`);
    } catch (err) {
      toast.error('Impor gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <FileActionsContext.Provider
      value={{ newBlankFile, importSop: () => fileInputRef.current?.click(), openAiDialog, openFile, isImporting }}
    >
      {children}
      <input ref={fileInputRef} type="file" accept={ACCEPT} className="hidden" onChange={handleFileSelected} />

      {isImporting && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/20">
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl text-xs">
            <Loader2 size={14} className="animate-spin" /> Mengimpor dokumen...
          </div>
        </div>
      )}

      {aiOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => setAiOpen(false)} />
          <form
            onSubmit={submitAi}
            className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} />
                <h3 className="text-sm font-semibold">Generate an AI Diagram</h3>
              </div>
              <button type="button" onClick={() => setAiOpen(false)} className="text-neutral-400 hover:text-neutral-800 dark:hover:text-white">
                <X size={16} />
              </button>
            </div>
            <textarea
              autoFocus
              rows={4}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Deskripsikan proses SOP yang ingin dibuat menjadi diagram BPMN..."
              className="w-full resize-none rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 p-3 text-xs outline-none focus:border-neutral-400 text-neutral-900 dark:text-white"
            />
            <div className="flex flex-wrap gap-1.5">
              {BUILTIN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAiPrompt(p.prompt)}
                  className="text-[10px] px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300"
                >
                  {p.title}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAiOpen(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-100"
              >
                Generate <ArrowRight size={13} />
              </button>
            </div>
          </form>
        </div>
      )}
    </FileActionsContext.Provider>
  );
};

export const useFileActions = (): FileActionsContextType => {
  const ctx = useContext(FileActionsContext);
  if (!ctx) throw new Error('useFileActions must be used within a FileActionsProvider');
  return ctx;
};
