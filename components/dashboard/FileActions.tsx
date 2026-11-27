'use client';

import React, { createContext, useContext, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, X, ArrowRight, Loader2 } from 'lucide-react';
import { useWorkspace, ProcessItem } from './WorkspaceContext';
import { useToast } from '@/components/ui/Toast';
import { DASHBOARD_PRESETS, useOrgType } from '@/lib/persona';

/** Built-in presets follow the organisation type chosen at onboarding. */
export function useBuiltinPresets() {
  const { orgType } = useOrgType();
  return DASHBOARD_PRESETS[orgType || 'pemerintah'];
}

const ACCEPT = '.txt,.md,.sop,.pdf,.docx';

interface FileActionsContextType {
  newBlankFile: () => void;
  importSop: () => void;
  openAiDialog: (prompt?: string) => void;
  /** Create a file from a full SOP text (e.g. a Discover reference) and open it in the editor. */
  createFromText: (title: string, text: string) => Promise<void>;
  openFile: (item: ProcessItem) => void;
  isImporting: boolean;
}

const FileActionsContext = createContext<FileActionsContextType | undefined>(undefined);

export const FileActionsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const toast = useToast();
  const builtinPresets = useBuiltinPresets();
  const { addProcess, touchProcess, activeView, setActiveView, isDemo } = useWorkspace();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');

  const currentFolderId = activeView.startsWith('folder:') ? activeView.slice(7) : null;

  // The editor loads the file (narrative, XML) from the backend by id.
  const goToEditor = (id: string) => router.push(`/tools?id=${encodeURIComponent(id)}`);

  const newBlankFile = async () => {
    if (isDemo) {
      toast.info('Mode Demo', 'Fitur buat diagram baru memerlukan akun terdaftar. Silakan daftar akun gratis untuk mencoba.');
      return;
    }
    const created = await addProcess({
      title: 'Untitled File',
      description: '',
      elementsCount: 0,
      status: 'draft',
      isStarred: false,
      category: 'Diagram BPMN',
      folderId: currentFolderId,
    });
    if (!created) return;
    toast.success('File baru dibuat', 'Membuka editor BPMN...');
    goToEditor(created.id);
  };

  const openFile = (item: ProcessItem) => {
    if (isDemo) {
      toast.info('Mode Demo', `Diagram "${item.title}" siap dibuka di editor setelah Anda mendaftar akun.`);
      return;
    }
    touchProcess(item.id);
    goToEditor(item.id);
  };

  const createFromText = async (title: string, text: string) => {
    if (isDemo) {
      toast.info('Mode Demo', `Pembuatan diagram dari "${title}" memerlukan akun terdaftar.`);
      return;
    }
    const created = await addProcess({
      title,
      description: text.slice(0, 140).replace(/\s+/g, ' '),
      content: text,
      elementsCount: 0,
      status: 'draft',
      isStarred: false,
      category: 'Dokumen SOP',
      folderId: currentFolderId,
    });
    if (!created) return;
    toast.success('Membuat diagram dari SOP referensi', `"${title}"`);
    goToEditor(created.id);
  };

  const openAiDialog = (prompt = '') => {
    if (isDemo) {
      toast.info('Mode Demo', 'Fitur AI Diagram Generator memerlukan akun terdaftar. Silakan daftar untuk mencoba.');
      return;
    }
    setAiPrompt(prompt);
    setAiOpen(true);
  };

  const submitAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemo) {
      toast.info('Mode Demo', 'Fitur AI Diagram Generator memerlukan akun terdaftar.');
      return;
    }
    const text = aiPrompt.trim();
    if (!text) {
      toast.error('Prompt kosong', 'Deskripsikan proses yang ingin dibuat.');
      return;
    }
    const title = text.length > 60 ? `${text.slice(0, 57)}...` : text;
    const created = await addProcess({
      title,
      description: text,
      content: text,
      elementsCount: 0,
      status: 'draft',
      isStarred: false,
      category: 'AI Diagram',
      folderId: currentFolderId,
    });
    if (!created) return;
    setAiOpen(false);
    toast.success('Membuat diagram dengan AI', `"${title}"`);
    goToEditor(created.id);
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
      const filename = typeof data.filename === 'string' ? data.filename : 'SOP';
      const created = await addProcess({
        title: filename.replace(/\.[^.]+$/, ''),
        description: content.slice(0, 140).replace(/\s+/g, ' '),
        content,
        elementsCount: 0,
        status: 'draft',
        isStarred: false,
        category: 'Dokumen SOP',
        folderId: currentFolderId,
      });
      if (!created) return; // addProcess already reported the error
      if (!currentFolderId) setActiveView('all');
      toast.success('Dokumen SOP diimpor', `"${filename}" berhasil ditambahkan.`);
    } catch (err) {
      toast.error('Impor gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportClick = () => {
    if (isDemo) {
      toast.info('Mode Demo', 'Fitur impor dokumen SOP (PDF, Word, teks) memerlukan akun terdaftar. Silakan daftar untuk mencoba.');
      return;
    }
    fileInputRef.current?.click();
  };

  return (
    <FileActionsContext.Provider
      value={{ newBlankFile, importSop: handleImportClick, openAiDialog, createFromText, openFile, isImporting }}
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
                <h3 className="text-sm font-semibold">Buat diagram dengan AI</h3>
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
              {builtinPresets.map((p) => (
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
