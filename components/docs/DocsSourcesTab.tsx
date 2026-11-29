'use client';

import { confirmAction } from '@/components/ui/ConfirmDialog';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  Globe,
  BookOpen,
  Upload,
  Plus,
  Search,
  Trash2,
  Eye,
  Check,
  ExternalLink,
  Loader2,
  X,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import {
  ReferenceRow,
  listReferences,
  createReference,
  deleteReference,
  getReference,
  fetchWebSource,
  WebSourceResult,
} from '@/lib/api/references';
import { useSelectedReferences, MAX_SELECTED_REFERENCES } from '@/lib/references/selection';
import { useReferenceSop } from '@/lib/discover/selection';
import { REFERENCE_SOPS, ReferenceSop } from '@/lib/discover/library';
import { formatSize } from '@/lib/chat/attachments';
import { relativeTime } from '@/lib/chat/history';
import { uploadSopFile } from '@/lib/client/uploadSop';

const ACCEPTED_FILE_TYPES = ['.pdf', '.docx', '.txt', '.md'];

interface DocsSourcesTabProps {
  isNarrow?: boolean;
}

export const DocsSourcesTab: React.FC<DocsSourcesTabProps> = ({ isNarrow: propIsNarrow }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [internalNarrow, setInternalNarrow] = useState(false);

  useEffect(() => {
    if (propIsNarrow !== undefined) return;
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setInternalNarrow(entry.contentRect.width < 360);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [propIsNarrow]);

  const isNarrow = propIsNarrow !== undefined ? propIsNarrow : internalNarrow;

  const [rows, setRows] = useState<ReferenceRow[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  // Selected references for active AI context
  const { selected, toggle } = useSelectedReferences();
  const { reference: activeExampleSop, setReference: setActiveExampleSop } = useReferenceSop();

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [modalInitialMode, setModalInitialMode] = useState<'file' | 'web' | 'note' | 'sop'>('file');
  const [previewDoc, setPreviewDoc] = useState<{ id: string; title: string; kind?: string | null; filename?: string | null; text: string } | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const load = () => {
    listReferences()
      .then((r) => {
        setRows(r);
        setError('');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat sumber.'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (row: ReferenceRow) => {
    if (!(await confirmAction({ title: `Hapus sumber "${row.title}"?`, confirmLabel: 'Hapus', danger: true }))) return;
    try {
      await deleteReference(row.id);
      if (selected.includes(row.id)) toggle(row.id);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus sumber.');
    }
  };

  const handleOpenPreview = async (row: ReferenceRow) => {
    setIsLoadingPreview(true);
    try {
      const full = await getReference(row.id);
      setPreviewDoc({
        id: full.id,
        title: full.title,
        kind: full.kind,
        filename: full.filename,
        text: full.text,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal memuat pratinjau sumber.');
    } finally {
      setIsLoadingPreview(false);
    }
  };

  // Filter sources
  const q = query.trim().toLowerCase();
  const filteredRows = (rows || []).filter((r) => {
    if (!q) return true;
    return r.title.toLowerCase().includes(q) || (r.filename || '').toLowerCase().includes(q);
  });

  const getSourceKindLabel = (kind?: string | null) => {
    const k = (kind || 'file').toLowerCase();
    if (k === 'web') return 'WEB';
    if (k === 'note') return 'CATATAN';
    if (k === 'sop') return 'SOP';
    if (k === 'pdf') return 'PDF';
    if (k === 'docx') return 'DOCX';
    return 'DOKUMEN';
  };

  return (
    <div ref={containerRef} className="space-y-3.5 select-text">
      {/* Header Tab Sumber: seragam dengan button dan typography standard */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex w-full items-center gap-2 shrink-0">
          <button
            onClick={() => {
              setModalInitialMode('file');
              setIsAddModalOpen(true);
            }}
            className="h-8.5 px-3 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity shadow-xs whitespace-nowrap flex-1"
          >
            <Plus size={14} strokeWidth={2.5} className="shrink-0" />
            <span>{isNarrow ? 'Sumber' : 'Tambah Sumber'}</span>
          </button>
          <button
            onClick={() => {
              setModalInitialMode('note');
              setIsAddModalOpen(true);
            }}
            className="h-8.5 px-3 py-1.5 rounded-full border border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 text-neutral-700 dark:text-neutral-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap flex-1"
          >
            <Plus size={14} strokeWidth={2.5} className="shrink-0" />
            <span>{isNarrow ? 'Catatan' : 'Tambah Catatan'}</span>
          </button>
        </div>
      </div>

      {/* Active example SOP indicator if chosen */}
      {activeExampleSop && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-md text-neutral-700 dark:text-neutral-300 border border-neutral-200/80 dark:border-neutral-700">
          <span className="truncate">
            Acuan gaya penulisan: <b className="font-semibold text-neutral-900 dark:text-white">{activeExampleSop.title}</b>
          </span>
          <button
            onClick={() => setActiveExampleSop(null)}
            className="text-neutral-500 hover:text-neutral-900 dark:hover:text-white shrink-0 font-medium text-md px-2 py-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
          >
            Lepas
          </button>
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-md text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search Input */}
      {(rows && rows.length > 0) && (
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isNarrow ? 'Telusuri sumber...' : 'Telusuri berkas, tautan web, atau catatan...'}
            className="w-full h-9 pl-9 pr-3 text-md sm:text-sm rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800/60 outline-none focus:border-neutral-400 dark:focus:border-neutral-500 transition-colors text-neutral-900 dark:text-white placeholder-neutral-400"
          />
        </div>
      )}

      {/* Source Cards List */}
      {rows === null ? (
        <div className="py-8 text-center text-md text-neutral-400 dark:text-neutral-500">
          <Loader2 size={16} className="animate-spin inline mr-2" /> Memuat sumber referensi...
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="py-10 px-4 text-center space-y-2.5 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-900/30">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">
            {rows.length === 0 ? 'Pustaka Sumber Masih Kosong' : `Tidak ada sumber yang cocok`}
          </p>
          <p className="text-md text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto leading-relaxed">
            {rows.length === 0
              ? 'Tambahkan berkas SOP, peraturan, tautan web, atau catatan penting sebagai acuan bagi AI saat menyusun diagram BPMN 2.0.'
              : `Pencarian "${query}" tidak ditemukan. Coba gunakan kata kunci lain.`}
          </p>
          {rows.length === 0 && (
            <div className="pt-2">
              <button
                onClick={() => {
                  setModalInitialMode('file');
                  setIsAddModalOpen(true);
                }}
                className="h-8.5 px-4 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-md font-semibold inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap"
              >
                <Plus size={14} /> {isNarrow ? 'Tambah Sumber' : 'Tambahkan Sumber'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRows.map((r) => {
            const isSelected = selected.includes(r.id);
            const isFull = !isSelected && selected.length >= MAX_SELECTED_REFERENCES;

            return (
              <div
                key={r.id}
                className={`rounded-xl border transition-all text-xs ${
                  isNarrow ? 'p-3 space-y-2' : 'p-3.5 flex items-center justify-between gap-2.5'
                } ${
                  isSelected
                    ? 'border-neutral-400 dark:border-neutral-600 bg-neutral-50/80 dark:bg-neutral-800/60 shadow-xs'
                    : 'border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded-full shrink-0 uppercase tracking-wider">
                      {getSourceKindLabel(r.kind)}
                    </span>
                    <h4 className="font-semibold text-neutral-900 dark:text-white truncate text-md sm:text-sm" title={r.title}>
                      {r.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2 text-md text-neutral-500 dark:text-neutral-400 truncate">
                    <span>{r.words.toLocaleString('id-ID')} kata</span>
                    {r.size > 0 && <span>• {formatSize(r.size)}</span>}
                    {r.kind === 'web' && r.filename && (
                      <>
                        <span>•</span>
                        <a
                          href={r.filename}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline text-blue-600 dark:text-blue-400 truncate max-w-[140px] inline-flex items-center gap-1"
                          title={r.filename}
                        >
                          <ExternalLink size={11} />
                          <span>link</span>
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {/* Controls */}
                <div className={`flex items-center gap-1.5 shrink-0 ${isNarrow ? 'justify-between pt-1.5 border-t border-neutral-100 dark:border-neutral-800/70' : 'self-center'}`}>
                  <button
                    onClick={() => toggle(r.id)}
                    disabled={isFull}
                    aria-pressed={isSelected}
                    title={
                      isFull
                        ? `Maksimal ${MAX_SELECTED_REFERENCES} sumber dapat aktif`
                        : isSelected
                        ? 'Klik untuk menonaktifkan dari konteks AI'
                        : 'Jadikan acuan aktif AI'
                    }
                    className={`h-7.5 px-3 rounded-full text-md font-semibold inline-flex items-center gap-1.5 transition-all disabled:opacity-40 whitespace-nowrap ${
                      isSelected
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-xs'
                        : 'border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {isSelected && <Check size={13} strokeWidth={2.5} />}
                    <span>{isSelected ? 'Aktif' : 'Pilih'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenPreview(r)}
                      disabled={isLoadingPreview}
                      title="Pratinjau isi dokumen"
                      className="w-7.5 h-7.5 rounded-full border border-transparent hover:border-neutral-200 dark:hover:border-neutral-700 flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                    >
                      <Eye size={14} />
                    </button>

                    <button
                      onClick={() => handleDelete(r)}
                      title="Hapus sumber"
                      className="w-7.5 h-7.5 rounded-full border border-transparent hover:border-rose-200 dark:hover:border-rose-900/50 flex items-center justify-center text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Source Modal */}
      {isAddModalOpen && (
        <AddSourceModal
          initialMode={modalInitialMode}
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={() => {
            setIsAddModalOpen(false);
            load();
          }}
        />
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <PreviewSourceModal
          doc={previewDoc}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
};

interface AddSourceModalProps {
  initialMode?: 'file' | 'web' | 'note' | 'sop';
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * Unified all-in-one modal (NotebookLM style):
 * No separate rigid tabs; includes top web input, source type pills, and file dropzone/inline inputs.
 */
const AddSourceModal: React.FC<AddSourceModalProps> = ({ initialMode = 'file', onClose, onSuccess }) => {
  const [activePill, setActivePill] = useState<'file' | 'web' | 'note' | 'sop'>(initialMode);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  // File state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Web state
  const [webUrl, setWebUrl] = useState('');
  const [fetchedWeb, setFetchedWeb] = useState<WebSourceResult | null>(null);

  // Note state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Handle File Submit
  const handleUploadFile = async (fileToUpload?: File) => {
    const f = fileToUpload || selectedFile;
    if (!f) {
      setError('Silakan pilih berkas dokumen terlebih dahulu.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const json = await uploadSopFile(f, { onProgress: (p) => setUploadProgress(p.label) });
      if (typeof json?.content !== 'string') throw new Error(`Gagal membaca berkas ${f.name}.`);
      const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
      await createReference({
        title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || f.name,
        filename: f.name,
        kind: ext.slice(1) || 'file',
        size: f.size,
        pages: typeof json.pages === 'number' ? json.pages : undefined,
        text: json.content,
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Gagal mengunggah berkas.');
    } finally {
      setLoading(false);
      setUploadProgress('');
    }
  };

  // Handle Web Fetch & Submit
  const handleFetchWeb = async () => {
    if (!webUrl.trim()) {
      setError('Silakan masukkan tautan URL situs web.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await fetchWebSource(webUrl.trim());
      setFetchedWeb(data);
    } catch (err: any) {
      setError(err?.message || 'Gagal mengambil konten dari URL website.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveWebSource = async () => {
    if (!fetchedWeb) return;
    setLoading(true);
    try {
      await createReference({
        title: fetchedWeb.title || fetchedWeb.hostname,
        filename: fetchedWeb.url,
        kind: 'web',
        size: fetchedWeb.size,
        text: fetchedWeb.content,
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan tautan web sebagai sumber.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Note Submit
  const handleSaveNote = async () => {
    if (!noteTitle.trim()) {
      setError('Judul catatan wajib diisi.');
      return;
    }
    if (!noteContent.trim()) {
      setError('Isi catatan tidak boleh kosong.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await createReference({
        title: noteTitle.trim(),
        kind: 'note',
        size: noteContent.length,
        text: noteContent.trim(),
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan catatan.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Example SOP Pick
  const handlePickExampleSop = async (sop: ReferenceSop) => {
    setLoading(true);
    try {
      await createReference({
        title: `Contoh SOP: ${sop.title}`,
        filename: `${sop.id}.sop`,
        kind: 'sop',
        size: sop.text.length,
        text: sop.text,
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Gagal menambahkan contoh SOP.');
    } finally {
      setLoading(false);
    }
  };

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-xl flex flex-col max-h-[88vh] overflow-hidden transition-colors my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 pt-4 pb-2 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-md text-neutral-900 dark:text-white">Tambahkan sumber</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-5 py-3 overflow-y-auto space-y-3.5 text-sm">
          {error && (
            <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-md flex items-center gap-1.5">
              <AlertCircle size={13} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Quick URL Input Bar (persis seperti di screenshot NotebookLM) */}
          <div className="relative flex items-center rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/60 dark:bg-neutral-800/60 focus-within:border-neutral-400 dark:focus-within:border-neutral-500 transition-colors">
            <Globe size={13} className="ml-3 text-neutral-400 shrink-0" />
            <input
              value={webUrl}
              onChange={(e) => {
                setWebUrl(e.target.value);
                setFetchedWeb(null);
                if (activePill !== 'web') setActivePill('web');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleFetchWeb();
                }
              }}
              placeholder="Tempel tautan situs web atau cari..."
              className="w-full h-9 pl-2.5 pr-8 text-md bg-transparent outline-none text-neutral-900 dark:text-white placeholder-neutral-400"
            />
            <button
              onClick={handleFetchWeb}
              disabled={!webUrl.trim() || loading}
              title="Ambil konten web"
              className="absolute right-2 w-6 h-6 rounded-full flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white disabled:opacity-30"
            >
              {loading && activePill === 'web' && !fetchedWeb ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <ArrowRight size={13} />
              )}
            </button>
          </div>

          {/* Source Type Action Pills (Upload file, Situs, Teks yang disalin, Contoh SOP) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => { setActivePill('file'); setError(''); }}
              className={`h-7 px-3 rounded-full text-md font-medium inline-flex items-center gap-1.5 transition-all ${
                activePill === 'file'
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-xs'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              <Upload size={12} />
              <span>Upload file</span>
            </button>

            <button
              type="button"
              onClick={() => { setActivePill('web'); setError(''); }}
              className={`h-7 px-3 rounded-full text-md font-medium inline-flex items-center gap-1.5 transition-all ${
                activePill === 'web'
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-xs'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              <Globe size={12} />
              <span>Situs</span>
            </button>

            <button
              type="button"
              onClick={() => { setActivePill('note'); setError(''); }}
              className={`h-7 px-3 rounded-full text-md font-medium inline-flex items-center gap-1.5 transition-all ${
                activePill === 'note'
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-xs'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              <FileText size={12} />
              <span>Teks yang disalin</span>
            </button>

            <button
              type="button"
              onClick={() => { setActivePill('sop'); setError(''); }}
              className={`h-7 px-3 rounded-full text-md font-medium inline-flex items-center gap-1.5 transition-all ${
                activePill === 'sop'
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-xs'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              <BookOpen size={12} />
              <span>Contoh SOP</span>
            </button>
          </div>

          {/* ACTIVE PILL CONTENT AREA */}

          {/* 1. FILE UPLOAD DROPZONE */}
          {activePill === 'file' && (
            <div className="space-y-3 pt-1">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) {
                    setSelectedFile(f);
                    handleUploadFile(f);
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all space-y-2 ${
                  isDragging
                    ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                    : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center justify-center mx-auto">
                  <Upload size={15} />
                </div>
                <div>
                  <p className="font-medium text-neutral-900 dark:text-white">
                    {selectedFile ? selectedFile.name : 'Tarik lalu lepas file untuk menguploadnya'}
                  </p>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                    Jenis file yang didukung: pdf, docx, txt, md
                  </p>
                </div>
                {selectedFile && (
                  <span className="inline-block px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-medium">
                    {formatSize(selectedFile.size)}
                  </span>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_FILE_TYPES.join(',')}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setSelectedFile(f);
                }}
              />

              {selectedFile && (
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => handleUploadFile()}
                    disabled={loading}
                    className="w-full h-8 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-md font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {loading && <Loader2 size={13} className="animate-spin" />}
                    <span>{loading ? `${uploadProgress || 'Mengunggah'}...` : 'Simpan Sumber Berkas'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 2. WEB SOURCE PREVIEW */}
          {activePill === 'web' && (
            <div className="space-y-3 pt-1">
              {fetchedWeb ? (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 bg-neutral-50/50 dark:bg-neutral-800/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-neutral-900 dark:text-white truncate max-w-xs">
                      {fetchedWeb.title || fetchedWeb.hostname}
                    </span>
                    <span className="text-[10px] text-neutral-400 tabular-nums">
                      {fetchedWeb.words.toLocaleString('id-ID')} kata
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 line-clamp-3 leading-relaxed">
                    {fetchedWeb.content.slice(0, 240)}...
                  </p>
                  <button
                    onClick={handleSaveWebSource}
                    disabled={loading}
                    className="w-full h-8 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium inline-flex items-center justify-center gap-1.5"
                  >
                    {loading ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                    <span>Simpan Sumber Web Ini</span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-neutral-400 text-center py-4">
                  Masukkan alamat URL pada kolom di atas, lalu tekan Enter atau panah untuk mengambil naskah.
                </p>
              )}
            </div>
          )}

          {/* 3. COPIED TEXT / NOTE */}
          {activePill === 'note' && (
            <div className="space-y-2.5 pt-1">
              <input
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Judul catatan atau nama regulasi..."
                className="w-full h-8 px-3 text-md rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-neutral-400 text-neutral-900 dark:text-white"
              />
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Tempel teks, pasal peraturan, atau naskah proses di sini..."
                rows={5}
                className="w-full p-3 text-md rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-neutral-400 resize-none leading-relaxed text-neutral-900 dark:text-white"
              />
              <button
                onClick={handleSaveNote}
                disabled={!noteTitle.trim() || !noteContent.trim() || loading}
                className="w-full h-8 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-md font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                {loading && <Loader2 size={13} className="animate-spin" />}
                <span>Simpan Catatan</span>
              </button>
            </div>
          )}

          {/* 4. EXAMPLE SOPS */}
          {activePill === 'sop' && (
            <div className="space-y-1.5 pt-1 max-h-56 overflow-y-auto pr-0.5">
              {REFERENCE_SOPS.map((sop) => (
                <div
                  key={sop.id}
                  className="p-2.5 rounded-lg border border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 transition-all flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-medium text-neutral-900 dark:text-white truncate block">
                      {sop.title}
                    </span>
                    <p className="text-[10.5px] text-neutral-400 line-clamp-1 mt-0.5">
                      {sop.sector} · {sop.summary}
                    </p>
                  </div>
                  <button
                    onClick={() => handlePickExampleSop(sop)}
                    disabled={loading}
                    className="px-2.5 py-1 rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 text-[11px] font-medium shrink-0"
                  >
                    Pilih
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

interface PreviewSourceModalProps {
  doc: {
    id: string;
    title: string;
    kind?: string | null;
    filename?: string | null;
    text: string;
  };
  onClose: () => void;
}

const PreviewSourceModal: React.FC<PreviewSourceModalProps> = ({ doc, onClose }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-xl flex flex-col max-h-[85vh] overflow-hidden transition-colors my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <div className="min-w-0 flex-1 pr-3">
            <h3 className="font-semibold text-md text-neutral-900 dark:text-white truncate">
              {doc.title}
            </h3>
            <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
              {doc.filename || (doc.kind ? doc.kind.toUpperCase() : 'Dokumen')} • {doc.text.split(/\s+/).length} kata
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
          >
            <X size={15} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto font-mono text-[11px] leading-relaxed whitespace-pre-wrap select-text text-neutral-800 dark:text-neutral-200 bg-neutral-50/50 dark:bg-neutral-950/40">
          {doc.text}
        </div>
      </div>
    </div>,
    document.body
  );
};
