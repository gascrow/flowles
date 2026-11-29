'use client';

import { confirmAction } from '@/components/ui/ConfirmDialog';
import { ComplianceRulesTab } from '@/components/references/ComplianceRulesTab';
import { InfoTip } from '@/components/ui/InfoTip';
import { PRIMARY_BTN, SEARCH_ICON, SEARCH_INPUT, SEARCH_WRAP, SEGMENT, SEGMENT_BTN, TOOLBAR, TOOLBAR_RIGHT } from '@/components/ui/toolbar';
import React, { useEffect, useRef, useState } from 'react';
import { Upload, Loader2, Trash2, FileText, Search, Check, GitCompare } from 'lucide-react';
import { RegulationImpactModal } from '@/components/references/RegulationImpactModal';
import { ReferenceRow, createReference, deleteReference, listReferences } from '@/lib/api/references';
import { useSelectedReferences, MAX_SELECTED_REFERENCES } from '@/lib/references/selection';
import { formatSize } from '@/lib/chat/attachments';
import { relativeTime } from '@/lib/chat/history';
import { useWorkspace } from '@/components/dashboard/WorkspaceContext';
import { useToast } from '@/components/ui/Toast';
import { DemoInteractiveTooltip } from '@/components/demo/DemoInteractiveTooltip';
import { uploadSopFile } from '@/lib/client/uploadSop';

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
  // Dokumen: the regulations and documents themselves. Aturan: checks taken from them, run on every SOP.
  const [tab, setTab] = useState<'docs' | 'rules'>('docs');
  // The rules tab puts its buttons into the shared toolbar row.
  const [ruleActions, setRuleActions] = useState<HTMLDivElement | null>(null);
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
        const json = await uploadSopFile(file, {
          knowledgeId: destination || undefined,
          onProgress: (p) => setUploading(`${file.name}: ${p.label.toLowerCase()}`),
        });
        if (destination && json?.indexed === true) {
          setIndexed((count) => count + 1);
          continue;
        }
        if (destination) throw new Error('Knowledge belum mengonfirmasi pengindeksan.');
        if (typeof json?.content !== 'string') throw new Error(`Gagal membaca ${file.name}.`);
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
    if (!(await confirmAction({ title: `Hapus "${row.title}" dari pustaka?`, message: 'Dokumen ini dihapus permanen dan tidak bisa dikembalikan.', confirmLabel: 'Hapus', danger: true }))) return;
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
      <div className={TOOLBAR}>
        <div className={SEGMENT}>
          {(
            [
              ['docs', `Dokumen${rows ? ` (${rows.length})` : ''}`],
              ['rules', 'Aturan kepatuhan'],
            ] as const
          ).map(([id, text]) => (
            <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id} className={SEGMENT_BTN}>
              {text}
            </button>
          ))}
        </div>
        {tab === 'docs' ? (
          <div className={TOOLBAR_RIGHT}>
            <label className={SEARCH_WRAP}>
              <Search size={14} className={SEARCH_ICON} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari dokumen..." aria-label="Cari dokumen referensi" className={SEARCH_INPUT} />
            </label>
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
                className={PRIMARY_BTN}
              >
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {uploading ? `Membaca ${uploading}...` : 'Unggah dokumen'}
              </button>
            </DemoInteractiveTooltip>
            <input ref={fileRef} type="file" accept={ACCEPTED.join(',')} multiple className="hidden" onChange={(e) => upload(Array.from(e.target.files || []))} />
          </div>
        ) : (
          <div ref={setRuleActions} className={TOOLBAR_RIGHT} />
        )}
      </div>

      {tab === 'rules' ? (
        <ComplianceRulesTab documents={(rows || []).map((r) => ({ id: r.id, title: r.title }))} actionsTarget={ruleActions} />
      ) : (
      <>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500">
        <span>
          {selected.length}/{MAX_SELECTED_REFERENCES} dokumen dipakai di chat dan pembuatan diagram
        </span>
        <label className="flex items-center gap-2">
          ID koleksi Knowledge
          <input
            value={knowledgeId}
            onChange={(event) => setKnowledgeId(event.target.value)}
            disabled={!!uploading}
            maxLength={100}
            placeholder="Opsional"
            className="w-48 h-8 px-3 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
          />
          <InfoTip label="Tentang koleksi Knowledge" align="right">
            Kosongkan untuk menyimpan di pustaka pribadi. Isi dengan ID koleksi Knowledge bila dokumen juga perlu diindeks ke koleksi itu (setelah disamarkan).
          </InfoTip>
        </label>
      </div>
      {indexed > 0 && <p role="status" className="text-sm text-neutral-600 dark:text-neutral-400">{indexed} dokumen tersamarkan ditambahkan ke Knowledge.</p>}
      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      {rows === null ? (
        <p className="text-sm text-neutral-500 py-6 text-center">Memuat pustaka...</p>
      ) : shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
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
                  <span className="block text-sm font-semibold text-neutral-900 dark:text-white truncate">{r.title}</span>
                  <span className="block text-xs text-neutral-500 dark:text-neutral-400">
                    {(r.kind || 'teks').toUpperCase()}
                    {r.pages ? ` · ${r.pages} halaman` : ''} · {r.words.toLocaleString('id-ID')} kata · {formatSize(r.size)} · diunggah {relativeTime(r.created_at)}
                  </span>
                </span>
                <button
                  onClick={() => toggle(r.id)}
                  disabled={full}
                  aria-pressed={on}
                  title={full ? `Maksimal ${MAX_SELECTED_REFERENCES} dokumen dipakai sekaligus` : on ? 'Berhenti memakai di chat' : 'Pakai di chat dan pembuatan diagram'}
                  className={`h-8 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 ${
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
                  className="h-8 px-2.5 rounded-full border border-neutral-200 dark:border-neutral-700 text-xs font-semibold inline-flex items-center gap-1 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  <GitCompare size={12} /> <span className="hidden sm:inline">Versi baru</span>
                </button>
                <button onClick={() => remove(r)} title="Hapus dokumen" aria-label={`Hapus ${r.title}`} className="p-2 rounded-full text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {compareBase && rows && <RegulationImpactModal base={compareBase} rows={rows} onClose={() => setCompareBase(null)} onUploaded={load} />}
      </>
      )}
    </section>
  );
};
