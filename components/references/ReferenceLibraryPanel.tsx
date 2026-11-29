'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Library, Upload, Loader2, Trash2, FileText, Search, Check, GitCompare } from 'lucide-react';
import { RegulationImpactModal } from '@/components/references/RegulationImpactModal';
import { ReferenceRow, createReference, deleteReference, listReferences } from '@/lib/api/references';
import { useSelectedReferences, MAX_SELECTED_REFERENCES } from '@/lib/references/selection';
import { formatSize } from '@/lib/chat/attachments';
import { relativeTime } from '@/lib/chat/history';
import { useWorkspace } from '@/components/dashboard/WorkspaceContext';
import { useToast } from '@/components/ui/Toast';
import { DemoInteractiveTooltip } from '@/components/demo/DemoInteractiveTooltip';

const ACCEPTED = ['.pdf', '.docx', '.txt', '.md'];

/**
 * Pustaka Referensi: the user's own documents (regulations, old SOPs, organisation structure, job
 * lists). Chosen documents are searched by the chat assistant and the diagram generator, which cite
 * the sections they use as [R1], [R2]...; the citations are checked against what was provided.
 */
export const ReferenceLibraryPanel: React.FC = () => {
  const [rows, setRows] = useState<ReferenceRow[] | null>(null);
  const [error, setError] = useState('');
  const [indexed, setIndexed] = useState(0);
  const [knowledgeId, setKnowledgeId] = useState('');
  const [uploading, setUploading] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [compareBase, setCompareBase] = useState<ReferenceRow | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { selected, toggle } = useSelectedReferences();
  const { isDemo } = useWorkspace();
  const toast = useToast();

  const load = () =>
    listReferences()
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat pustaka.'));
  useEffect(() => {
    load();
  }, []);

  const upload = async (files: File[]) => {
    if (isDemo) {
      toast.info('Mode Demo', 'Unggah dokumen referensi SOP memerlukan akun terdaftar.');
      return;
    }
    setError('');
    setIndexed(0);
    const destination = knowledgeId.trim();
    for (const file of files) {
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!ACCEPTED.includes(ext)) {
        setError(`Format "${file.name}" tidak didukung. Gunakan PDF, DOCX, TXT, atau MD.`);
        continue;
      }
      setUploading(file.name);
      try {
        const form = new FormData();
        form.append('file', file);
        if (destination) form.append('knowledgeId', destination);
        const res = await fetch('/api/upload-sop', { method: 'POST', body: form });
        const json = await res.json().catch(() => ({}));
        if (res.ok && destination && json.indexed === true) {
          setIndexed((count) => count + 1);
          continue;
        }
        if (destination) throw new Error(json.error || 'Knowledge belum mengonfirmasi pengindeksan.');
        if (!res.ok || typeof json.content !== 'string') throw new Error(json.error || `Gagal membaca ${file.name}.`);
        const filename = typeof json.filename === 'string' ? json.filename : 'SOP' + ext;
        await createReference({
          title: filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || filename,
          filename,
          kind: ext.slice(1),
          size: file.size,
          pages: typeof json.pages === 'number' ? json.pages : undefined,
          text: json.content,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : `Gagal mengunggah ${file.name}.`);
      }
    }
    setUploading(null);
    if (fileRef.current) fileRef.current.value = '';
    load();
  };

  const remove = async (row: ReferenceRow) => {
    if (!window.confirm(`Hapus "${row.title}" dari pustaka? Dokumen ini dihapus permanen dan tidak bisa dikembalikan.`)) return;
    try {
      await deleteReference(row.id);
      if (selected.includes(row.id)) toggle(row.id);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus dokumen.');
    }
  };

  const q = query.trim().toLowerCase();
  const shown = (rows || []).filter((r) => !q || r.title.toLowerCase().includes(q) || (r.filename || '').toLowerCase().includes(q));

  return (
    <section
      className="space-y-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length && !uploading) upload(files);
      }}
    >
      <div>
        <h2 className="text-base font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
          <Library size={16} /> Pustaka Referensi
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-2xl leading-relaxed">
          Unggah dokumen yang relevan: peraturan, SOP lama, struktur organisasi, atau daftar jabatan. Dokumen yang ditandai{' '}
          <b>Dipakai di chat</b> dicari setiap kali AI menjawab atau membuat diagram, dan bagian yang dipakai dikutip sebagai sumber [R1], [R2]
          yang dicek kebenarannya. Pustaka pribadi hanya bisa dilihat oleh akun Anda.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <DemoInteractiveTooltip
          title="Pustaka Referensi SOP"
          description="Unggah peraturan perundang-undangan, naskah dinas, atau SOP acuan sebagai sumber pengetahuan AI."
          position="bottom"
        >
          <button
            onClick={() => {
              if (isDemo) {
                toast.info('Mode Demo', 'Unggah dokumen referensi SOP memerlukan akun terdaftar.');
                return;
              }
              fileRef.current?.click();
            }}
            disabled={!!uploading}
            className="h-9 px-3.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {uploading ? `Membaca ${uploading}...` : 'Unggah dokumen'}
          </button>
        </DemoInteractiveTooltip>
        <input ref={fileRef} type="file" accept={ACCEPTED.join(',')} multiple className="hidden" onChange={(e) => upload(Array.from(e.target.files || []))} />
        <label className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari dokumen..."
            aria-label="Cari dokumen referensi"
            className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-neutral-400"
          />
        </label>
        <span className="text-[11px] text-neutral-500">
          {selected.length}/{MAX_SELECTED_REFERENCES} dipakai di chat
        </span>
      </div>

      <label className="block text-xs text-neutral-600 dark:text-neutral-400">
        ID koleksi Knowledge (opsional)
        <input
          value={knowledgeId}
          onChange={(event) => setKnowledgeId(event.target.value)}
          disabled={!!uploading}
          maxLength={100}
          placeholder="Kosongkan untuk menyimpan di pustaka pribadi"
          className="mt-1 block w-full max-w-sm h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
        />
      </label>
      {indexed > 0 && <p role="status" className="text-xs text-neutral-600 dark:text-neutral-400">{indexed} dokumen tersamarkan ditambahkan ke Knowledge.</p>}
      {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {rows === null ? (
        <p className="text-xs text-neutral-500 py-6 text-center">Memuat pustaka...</p>
      ) : shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
          {rows.length ? `Tidak ada dokumen yang cocok dengan "${query}".` : 'Belum ada dokumen. Klik "Unggah dokumen" atau seret berkas PDF/DOCX ke sini.'}
        </div>
      ) : (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 divide-y divide-neutral-100 dark:divide-neutral-800">
          {shown.map((r) => {
            const on = selected.includes(r.id);
            const full = !on && selected.length >= MAX_SELECTED_REFERENCES;
            return (
              <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                <span className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <FileText size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-neutral-900 dark:text-white truncate">{r.title}</span>
                  <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">
                    {(r.kind || 'teks').toUpperCase()}
                    {r.pages ? ` · ${r.pages} halaman` : ''} · {r.words.toLocaleString('id-ID')} kata · {formatSize(r.size)} · diunggah {relativeTime(r.created_at)}
                  </span>
                </span>
                <button
                  onClick={() => toggle(r.id)}
                  disabled={full}
                  aria-pressed={on}
                  title={full ? `Maksimal ${MAX_SELECTED_REFERENCES} dokumen dipakai sekaligus` : on ? 'Berhenti memakai di chat' : 'Pakai di chat dan pembuatan diagram'}
                  className={`h-8 px-3 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 ${
                    on
                      ? 'border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  {on && <Check size={12} />} {on ? 'Dipakai di chat' : 'Pakai di chat'}
                </button>
                <button
                  onClick={() => setCompareBase(r)}
                  title="Bandingkan dengan versi baru peraturan ini dan lihat SOP yang terdampak"
                  aria-label={`Bandingkan versi ${r.title}`}
                  className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-[11px] font-semibold inline-flex items-center gap-1 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  <GitCompare size={12} /> <span className="hidden sm:inline">Versi baru</span>
                </button>
                <button onClick={() => remove(r)} title="Hapus dokumen" aria-label={`Hapus ${r.title}`} className="p-2 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {compareBase && rows && <RegulationImpactModal base={compareBase} rows={rows} onClose={() => setCompareBase(null)} onUploaded={load} />}
    </section>
  );
};
