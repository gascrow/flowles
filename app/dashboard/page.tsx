'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  ArrowRight,
  Workflow,
  Star,
  Clock,
  Trash2,
  RotateCcw,
  AlertCircle,
  FileText,
  Search,
  ExternalLink,
  Plus,
  Undo2,
  FolderOpen,
} from 'lucide-react';
import { UserTopbar } from '@/components/dashboard/UserTopbar';
import { useWorkspace, ProcessItem } from '@/components/dashboard/WorkspaceContext';

const PRESET_PROMPTS = [
  'Alur persetujuan pengadaan barang dengan 3 level approval',
  'Penanganan komplain pelanggan e-commerce via customer service',
  'Prosedur audit internal kepatuhan data ISO 27001',
  'Alur onboarding karyawan baru & setup perangkat IT',
];

export default function UserDashboardPage() {
  const router = useRouter();
  const {
    activeTeam,
    activeTab,
    setActiveTab,
    processes,
    searchQuery,
    softDeleteProcess,
    restoreProcess,
    permanentDeleteProcess,
    toggleStar,
  } = useWorkspace();

  const [promptText, setPromptText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const showTemporaryNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim()) return;
    try {
      sessionStorage.setItem('flowles_initial_prompt', promptText.trim());
    } catch {
      // ignore
    }
    router.push('/tools');
  };

  const handleSoftDelete = (id: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    softDeleteProcess(id);
    showTemporaryNotice(`"${title}" telah dipindahkan ke Tempat Sampah.`);
  };

  const handleRestore = (id: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    restoreProcess(id);
    showTemporaryNotice(`"${title}" berhasil dipulihkan.`);
  };

  const handlePermanentDelete = (id: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Apakah Anda yakin ingin menghapus permanen "${title}"?`)) {
      permanentDeleteProcess(id);
      showTemporaryNotice(`"${title}" telah dihapus secara permanen.`);
    }
  };

  // Filter processes based on activeTab, search query, and soft delete flag
  const displayedProcesses = processes.filter((item) => {
    // Search query match
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    // Trash view: only show soft-deleted items
    if (activeTab === 'trash') {
      return item.isDeleted === true;
    }

    // Normal views: exclude soft-deleted items
    if (item.isDeleted) return false;

    if (activeTab === 'drafts') return item.status === 'draft';
    if (activeTab === 'resources') return item.status === 'verified';
    return true; // 'recents' shows all active
  });

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#fafbfc] dark:bg-neutral-950 transition-colors">
      {/* Topbar with Direct Workspace Name (No duplicate logo, no right user avatar) */}
      <UserTopbar />

      {/* Main Scrollable Canvas */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {/* Floating Notification */}
        {notice && (
          <div className="p-3 px-4 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-medium shadow-lg flex items-center justify-between animate-in fade-in slide-in-from-top-2">
            <span>{notice}</span>
            <button
              onClick={() => setNotice(null)}
              className="text-neutral-400 hover:text-white dark:hover:text-black ml-3 text-xs"
            >
              ✕
            </button>
          </div>
        )}

        {/* 1. Hero AI Prompt Bar (Describe what you want to build - Figma Aligned) */}
        {activeTab !== 'trash' && (
          <section className="relative rounded-2xl p-5 sm:p-7 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 shadow-2xs overflow-hidden">
            <div className="relative z-10 space-y-3.5">
              <div className="flex items-center space-x-2">
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700">
                  <Sparkles size={12} className="text-amber-500 fill-amber-500" />
                  <span>AI Flow Generator</span>
                </span>
              </div>

              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
                  Describe what you want to build
                </h1>
                <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-2xl">
                  Ketik alur proses operasional dalam bahasa natural. AI akan mengekstrak tugas dan menghasilkan diagram BPMN 2.0 secara instan.
                </p>
              </div>

              {/* Prompt Input Form (Figma style) */}
              <form onSubmit={handlePromptSubmit} className="pt-1">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center p-1.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 focus-within:border-neutral-400 dark:focus-within:border-neutral-500 transition-all gap-2">
                  <input
                    type="text"
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                    placeholder="Make a file / Deskripsikan proses SOP yang ingin dibuat..."
                    className="flex-1 bg-transparent px-3 py-1.5 text-xs sm:text-sm text-neutral-900 dark:text-white placeholder-neutral-400 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!promptText.trim()}
                    className="inline-flex items-center justify-center space-x-2 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 transition shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  >
                    <span>Make a file</span>
                    <ArrowRight size={13} />
                  </button>
                </div>

                {/* Preset Chips */}
                <div className="flex items-center flex-wrap gap-1.5 pt-2.5">
                  <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500">
                    Contoh:
                  </span>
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
            </div>
          </section>
        )}

        {/* 2. Main Files / Processes Section */}
        <section className="space-y-3">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white tracking-tight">
                {activeTab === 'trash'
                  ? 'Tempat Sampah (Trash)'
                  : activeTab === 'drafts'
                  ? 'Draft Dokumen SOP'
                  : activeTab === 'resources'
                  ? 'Resources & Preset Terverifikasi'
                  : 'Recent Files'}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {activeTab === 'trash'
                  ? 'File yang dihapus tersimpan di sini sebelum dibersihkan permanen.'
                  : `Menampilkan dokumen proses untuk ruang kerja "${activeTeam.name}".`}
              </p>
            </div>

            {/* Quick Action when in Trash */}
            {activeTab === 'trash' && displayedProcesses.length > 0 && (
              <span className="text-xs text-neutral-400">
                {displayedProcesses.length} item di tempat sampah
              </span>
            )}
          </div>

          {/* Cards Grid (Figma listitem style) */}
          {displayedProcesses.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800">
              {activeTab === 'trash' ? (
                <>
                  <Trash2 size={28} className="mx-auto text-neutral-400 mb-2" />
                  <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                    Tempat sampah kosong
                  </p>
                  <p className="text-xs text-neutral-400 mt-1">
                    Tidak ada dokumen yang sedang dihapus.
                  </p>
                </>
              ) : (
                <>
                  <FileText size={28} className="mx-auto text-neutral-400 mb-2" />
                  <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                    Belum ada diagram yang sesuai
                  </p>
                  <p className="text-xs text-neutral-400 mt-1">
                    Mulai buat proses baru dengan form di atas atau buka editor BPMN.
                  </p>
                  <div className="pt-4">
                    <Link
                      href="/tools"
                      className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold"
                    >
                      <Plus size={13} />
                      <span>Buat File Baru</span>
                    </Link>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {displayedProcesses.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!item.isDeleted) {
                      router.push('/tools');
                    }
                  }}
                  className={`group relative rounded-xl bg-white dark:bg-neutral-900 border transition-all shadow-2xs flex flex-col justify-between overflow-hidden ${
                    item.isDeleted
                      ? 'border-neutral-200 dark:border-neutral-800 opacity-80'
                      : 'border-neutral-200/90 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 hover:shadow-md cursor-pointer'
                  }`}
                >
                  {/* Thumbnail Preview Banner */}
                  <div className="h-32 bg-neutral-50 dark:bg-neutral-800/40 p-4 relative flex items-center justify-center border-b border-neutral-100 dark:border-neutral-800/80 overflow-hidden">
                    {/* Abstract BPMN Preview Shapes */}
                    <div className="flex items-center space-x-2 opacity-50 group-hover:opacity-80 transition-opacity">
                      <div className="w-5 h-5 rounded-full border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" />
                      <div className="w-6 h-0.5 bg-neutral-300 dark:bg-neutral-600" />
                      <div className="w-14 h-7 rounded-md border border-neutral-400 dark:border-neutral-500 bg-white dark:bg-neutral-800 flex items-center justify-center text-[8px] font-mono">
                        Task
                      </div>
                      <div className="w-6 h-0.5 bg-neutral-300 dark:bg-neutral-600" />
                      <div className="w-5 h-5 rotate-45 border-2 border-amber-500 bg-amber-50 dark:bg-amber-950/40" />
                    </div>

                    {/* Top right actions */}
                    <div className="absolute top-2 right-2 flex items-center space-x-1">
                      {/* Active view: Star toggle and Trash button */}
                      {!item.isDeleted ? (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleStar(item.id);
                            }}
                            className={`p-1.5 rounded-md transition-colors ${
                              item.isStarred
                                ? 'text-amber-500 bg-white/90 dark:bg-neutral-800/90 shadow-2xs'
                                : 'text-neutral-400 hover:text-amber-500 bg-white/60 dark:bg-neutral-800/60'
                            }`}
                            title="Tandai Favorit"
                          >
                            <Star size={13} className={item.isStarred ? 'fill-amber-500' : ''} />
                          </button>

                          {/* Soft Delete (Pindahkan ke Sampah) button */}
                          <button
                            onClick={(e) => handleSoftDelete(item.id, item.title, e)}
                            className="p-1.5 rounded-md text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 bg-white/60 dark:bg-neutral-800/60 transition-colors"
                            title="Pindahkan ke Tempat Sampah"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60">
                          Di Tempat Sampah
                        </span>
                      )}
                    </div>

                    {/* Category Tag */}
                    <span className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/80 dark:bg-neutral-900/80 backdrop-blur-xs text-neutral-600 dark:text-neutral-300 border border-neutral-200/50 dark:border-neutral-700/50">
                      {item.category}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-neutral-900 dark:text-white line-clamp-1 group-hover:text-neutral-700 dark:group-hover:text-neutral-200 transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-2 mt-0.5 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    {/* Footer Actions or Metadata */}
                    <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-[11px] text-neutral-400 dark:text-neutral-500">
                      {item.isDeleted ? (
                        <div className="w-full flex items-center justify-between gap-2 pt-1">
                          {/* Restore Button */}
                          <button
                            onClick={(e) => handleRestore(item.id, item.title, e)}
                            className="flex-1 inline-flex items-center justify-center space-x-1 py-1 rounded-md bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-semibold text-[11px] transition"
                            title="Pulihkan dari tempat sampah"
                          >
                            <RotateCcw size={12} />
                            <span>Pulihkan</span>
                          </button>

                          {/* Permanent Delete Button */}
                          <button
                            onClick={(e) => handlePermanentDelete(item.id, item.title, e)}
                            className="px-2 py-1 rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-medium transition"
                            title="Hapus secara permanen"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center space-x-1">
                            <Clock size={11} />
                            <span>{item.updatedAt}</span>
                          </div>
                          <span className="font-medium text-neutral-700 dark:text-neutral-300">
                            {item.elementsCount} node
                          </span>
                        </>
                      )}
                    </div>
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
