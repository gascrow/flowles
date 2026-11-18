'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, ArrowRight, Star, Clock, Trash2, RotateCcw, FileText, Plus } from 'lucide-react';
import { UserTopbar } from '@/components/dashboard/UserTopbar';
import { useWorkspace, ProcessItem, formatRelativeTime } from '@/components/dashboard/WorkspaceContext';
import { useToast } from '@/components/ui/Toast';

const PRESET_PROMPTS = [
  'Alur persetujuan pengadaan barang dengan 3 level approval',
  'Penanganan komplain pelanggan e-commerce via customer service',
  'Prosedur audit internal kepatuhan data ISO 27001',
  'Alur onboarding karyawan baru & setup perangkat IT',
];

const SECTION_COPY: Record<string, { title: string; empty: string }> = {
  recents: { title: 'Recent files', empty: 'Belum ada file. Buat diagram baru atau impor dokumen SOP.' },
  drafts: { title: 'Drafts', empty: 'Belum ada draft. Impor dokumen SOP lewat menu ⋯ di kanan atas.' },
  resources: { title: 'Resources', empty: 'Belum ada resource terverifikasi.' },
  trash: { title: 'Trash', empty: 'Tempat sampah kosong.' },
};

function openInEditor(router: ReturnType<typeof useRouter>, text?: string, title?: string) {
  try {
    if (text) sessionStorage.setItem('flowles_initial_prompt', text);
    if (title) sessionStorage.setItem('flowles_initial_title', title);
  } catch {
    // ignore
  }
  router.push('/tools');
}

export default function UserDashboardPage() {
  const router = useRouter();
  const toast = useToast();
  const {
    activeTab,
    processes,
    searchQuery,
    softDeleteProcess,
    restoreProcess,
    permanentDeleteProcess,
    toggleStar,
  } = useWorkspace();

  const [promptText, setPromptText] = useState('');

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = promptText.trim();
    if (!text) {
      toast.error('Prompt kosong', 'Deskripsikan proses yang ingin dibuat.');
      return;
    }
    openInEditor(router, text);
  };

  const onSoftDelete = (item: ProcessItem, e: React.MouseEvent) => {
    e.stopPropagation();
    softDeleteProcess(item.id);
    toast.success('Dipindahkan ke Trash', `"${item.title}" bisa dipulihkan dari menu Trash.`);
  };

  const onRestore = (item: ProcessItem, e: React.MouseEvent) => {
    e.stopPropagation();
    restoreProcess(item.id);
    toast.success('File dipulihkan', `"${item.title}" kembali ke daftar file.`);
  };

  const onPermanentDelete = (item: ProcessItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Hapus permanen "${item.title}"? Tindakan ini tidak dapat dibatalkan.`)) return;
    permanentDeleteProcess(item.id);
    toast.success('Dihapus permanen', `"${item.title}" telah dihapus.`);
  };

  const q = searchQuery.toLowerCase();
  const displayed = processes.filter((item) => {
    const matches =
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    if (!matches) return false;
    if (activeTab === 'trash') return item.isDeleted === true;
    if (item.isDeleted) return false;
    if (activeTab === 'drafts') return item.status === 'draft';
    if (activeTab === 'resources') return item.status === 'verified';
    return true;
  });

  const copy = SECTION_COPY[activeTab];

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      <UserTopbar />

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {/* Prompt box ("Describe what you want to build") */}
        {activeTab !== 'trash' && (
          <section className="rounded-2xl p-5 sm:p-6 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-neutral-900 dark:text-white tracking-tight">
                Describe what you want to build
              </h2>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                <Sparkles size={10} /> AI
              </span>
            </div>

            <form onSubmit={handlePromptSubmit}>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center p-1.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 focus-within:border-neutral-400 dark:focus-within:border-neutral-500 transition-all gap-2">
                <input
                  type="text"
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Deskripsikan proses SOP yang ingin dibuat menjadi diagram BPMN..."
                  className="flex-1 bg-transparent px-3 py-1.5 text-xs sm:text-sm text-neutral-900 dark:text-white placeholder-neutral-400 outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 transition shadow-2xs shrink-0"
                >
                  Make a file
                  <ArrowRight size={13} />
                </button>
              </div>

              <div className="flex items-center flex-wrap gap-1.5 pt-2.5">
                {PRESET_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPromptText(p)}
                    className="text-[10px] px-2.5 py-0.5 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </form>
          </section>
        )}

        {/* Files */}
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white tracking-tight">{copy.title}</h2>
            {activeTab === 'trash' && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                File di sini masih bisa dipulihkan sebelum dihapus permanen.
              </p>
            )}
          </div>

          {displayed.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-dashed border-neutral-300 dark:border-neutral-700">
              {activeTab === 'trash' ? (
                <Trash2 size={26} className="mx-auto text-neutral-400 mb-2" />
              ) : (
                <FileText size={26} className="mx-auto text-neutral-400 mb-2" />
              )}
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {searchQuery ? `Tidak ada hasil untuk "${searchQuery}".` : copy.empty}
              </p>
              {activeTab !== 'trash' && !searchQuery && (
                <Link
                  href="/tools"
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold"
                >
                  <Plus size={13} /> Buat File
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {displayed.map((item) => (
                <div
                  key={item.id}
                  onClick={() => !item.isDeleted && openInEditor(router, item.content, item.title)}
                  className={`group rounded-xl bg-white dark:bg-neutral-900 border overflow-hidden flex flex-col transition-all shadow-2xs ${
                    item.isDeleted
                      ? 'border-neutral-200 dark:border-neutral-800 opacity-80'
                      : 'border-neutral-200/90 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 hover:shadow-md cursor-pointer'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="h-32 bg-neutral-50 dark:bg-neutral-800/40 relative flex items-center justify-center border-b border-neutral-100 dark:border-neutral-800/80">
                    <FileText size={28} className="text-neutral-300 dark:text-neutral-600" />
                    {!item.isDeleted && (
                      <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStar(item.id);
                          }}
                          className={`p-1.5 rounded-md bg-white/90 dark:bg-neutral-800/90 shadow-2xs ${
                            item.isStarred ? 'text-amber-500' : 'text-neutral-400 hover:text-amber-500'
                          }`}
                          title="Favorit"
                        >
                          <Star size={13} className={item.isStarred ? 'fill-amber-500' : ''} />
                        </button>
                        <button
                          onClick={(e) => onSoftDelete(item, e)}
                          className="p-1.5 rounded-md bg-white/90 dark:bg-neutral-800/90 shadow-2xs text-neutral-400 hover:text-rose-600"
                          title="Pindahkan ke Trash"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                    {item.isStarred && !item.isDeleted && (
                      <Star size={13} className="absolute top-3 left-3 text-amber-500 fill-amber-500" />
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-neutral-900 dark:text-white truncate">{item.title}</h4>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {item.isDeleted && item.deletedAt
                          ? `Dihapus ${formatRelativeTime(item.deletedAt).toLowerCase()}`
                          : `Edited ${formatRelativeTime(item.updatedAt).toLowerCase()}`}
                      </p>
                    </div>

                    {item.isDeleted ? (
                      <div className="flex items-center gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/80">
                        <button
                          onClick={(e) => onRestore(item, e)}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-md bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-semibold text-[11px]"
                        >
                          <RotateCcw size={12} /> Pulihkan
                        </button>
                        <button
                          onClick={(e) => onPermanentDelete(item, e)}
                          className="px-2 py-1 rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Hapus permanen"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-[10px] text-neutral-400 dark:text-neutral-500">
                        <Clock size={10} />
                        <span>{item.category}</span>
                        <span>·</span>
                        <span className="capitalize">{item.status}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
