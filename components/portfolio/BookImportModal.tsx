'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, BookOpen, Upload, Loader2, CheckCircle2, AlertTriangle, ExternalLink, FolderOpen, MinusCircle } from 'lucide-react';
import { splitSopBook, type BookSection } from '@/lib/sop/splitBook';
import { useWorkspace } from '@/components/dashboard/WorkspaceContext';
import { uploadSopFile } from '@/lib/client/uploadSop';
import { cancelBookImport, DEFAULT_SECONDS_PER_PROCEDURE, formatDuration, jobCounts, remainingSeconds, secondsPerProcedure, startBookImport, useBookJobs } from '@/lib/client/bookJobs';

type Row = BookSection & { on: boolean };

/** A folder name from the file name; a random download name ("AnWjoSZQ….pdf") gives a dated default. */
function folderNameFor(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  const looksRandom = !/\s/.test(base) && base.length > 16 && /[a-z]/.test(base) && /[A-Z]/.test(base);
  return !base || looksRandom ? `Buku SOP ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}` : base.slice(0, 80);
}

/**
 * Impor buku SOP: one document with many procedures becomes many diagrams. The document is split into
 * its procedures, the user checks the list, the titles and the target folder, then the server makes the
 * diagrams one after another in the background (privacy check, extraction with self-repair, quality
 * check) and saves each into the folder. The window only shows progress: it can be closed, and reopened
 * from the dashboard progress pill, without stopping the import.
 */
export const BookImportModal: React.FC<{ onClose: () => void; onDone?: () => void; jobId?: string | null }> = ({ onClose, onDone, jobId: initialJobId = null }) => {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [reading, setReading] = useState(false);
  const [readProgress, setReadProgress] = useState('');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [folderName, setFolderName] = useState('');
  const [jobId, setJobId] = useState<string | null>(initialJobId);
  const fileRef = useRef<HTMLInputElement>(null);
  const { createFolder, folders, setActiveView, activeTeam, refreshFiles } = useWorkspace();
  const jobs = useBookJobs();
  const job = jobId ? jobs.find((j) => j.id === jobId) || null : null;
  const folder = job?.folderId ? folders.find((f) => f.id === job.folderId) || null : null;
  const counts = job ? jobCounts(job) : null;
  const measured = secondsPerProcedure(null, jobs);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // New diagrams appear in the file list as they are saved.
  const doneCount = counts?.done ?? 0;
  useEffect(() => {
    if (doneCount) refreshFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneCount]);
  useEffect(() => {
    if (job && job.status !== 'running') onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.status]);

  const read = async (file: File) => {
    setError('');
    setReading(true);
    setFileName(file.name);
    setFolderName(folderNameFor(file.name));
    try {
      // Plain text is read here (nothing leaves the browser until a procedure is generated, and generation
      // runs the privacy check). PDF and DOCX need the server's extraction and OCR.
      let content: string;
      if (/\.(txt|md)$/i.test(file.name)) {
        content = await file.text();
      } else {
        const json = await uploadSopFile(file, { onProgress: (p) => setReadProgress(p.label) });
        if (typeof json?.content !== 'string') throw new Error(`Gagal membaca ${file.name}.`);
        content = json.content;
      }
      setRows(splitSopBook(content).map((s) => ({ ...s, on: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca dokumen.');
    } finally {
      setReading(false);
      setReadProgress('');
    }
  };

  const start = async () => {
    if (!rows) return;
    const chosen = rows.filter((r) => r.on);
    if (!chosen.length) return;
    setStarting(true);
    setError('');
    try {
      // All diagrams of one book go into one folder.
      const name = folderName.trim() || folderNameFor(fileName);
      const target = createFolder(name);
      const started = await startBookImport({
        bookName: name,
        folderId: target?.id ?? null,
        teamId: activeTeam?.id ?? null,
        rows: chosen.map((r) => ({ title: r.title, text: r.text })),
      });
      setJobId(started.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai impor.');
    } finally {
      setStarting(false);
    }
  };

  const chosenCount = (rows || []).filter((r) => r.on).length;
  const running = job?.status === 'running';

  // Rendered on <body>: inside the dashboard a scrolled or transformed panel would clip the backdrop.
  return createPortal(
    <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-2xl max-h-[calc(100vh-32px)] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Impor buku SOP">
        <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
          <BookOpen size={16} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-neutral-900 dark:text-white">Impor buku SOP</p>
            <p className="text-[11px] text-neutral-500 truncate">{job?.bookName || fileName || 'Satu dokumen berisi banyak prosedur menjadi banyak diagram'}</p>
          </div>
          <button onClick={onClose} aria-label="Tutup" title={running ? 'Tutup, impor tetap berjalan' : 'Tutup'} className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {!rows && !job && !jobId && (
            <div className="space-y-3">
              <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                Unggah buku SOP (PDF, DOCX, atau TXT). Flowles memecahnya per prosedur: dari kepala tabel PermenPAN-RB (&ldquo;Nama SOP&rdquo;), sampul
                bernomor dokumen, judul seperti &ldquo;SOP Pengajuan Cuti&rdquo;, judul bernomor atau BAB. Periksa daftarnya, lalu setiap prosedur dibuat menjadi diagram
                sendiri dan disimpan bersama dalam satu folder.
              </p>
              <button onClick={() => fileRef.current?.click()} disabled={reading} className="h-9 px-3.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">
                {reading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {reading ? `${readProgress || 'Membaca dokumen'}…` : 'Pilih dokumen'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) read(f);
                  e.target.value = '';
                }}
              />
            </div>
          )}
          {error && (
            <p className="flex items-start gap-1.5 text-rose-700 dark:text-rose-300">
              <AlertTriangle size={13} className="mt-px shrink-0" /> {error}
            </p>
          )}

          {jobId && !job && <p className="text-neutral-500">Memuat status impor…</p>}

          {rows && !jobId && (
            <>
              <p className="text-neutral-600 dark:text-neutral-300">
                {rows.length === 1 ? 'Tidak ditemukan pembagian prosedur: dokumen ini dibaca sebagai satu SOP.' : `Ditemukan ${rows.length} prosedur.`} Ubah judul atau hapus centang yang tidak
                perlu. Pembuatan berjalan di server satu per satu: {chosenCount} diagram, perkiraan{' '}
                <b>{formatDuration(chosenCount * (measured ?? DEFAULT_SECONDS_PER_PROCEDURE))}</b>
                {measured ? ` (rata-rata ${Math.round(measured)} detik per prosedur dari impor sebelumnya)` : ' (sekitar 30–90 detik per prosedur, tergantung model)'}. Jendela ini boleh
                ditutup: progresnya tetap terlihat di dashboard.
              </p>
              <label className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                <span className="shrink-0">Simpan ke folder</span>
                <input
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  aria-label="Nama folder tujuan"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-full border border-neutral-200 dark:border-neutral-700 bg-transparent text-xs text-neutral-900 dark:text-white outline-none focus:border-neutral-400"
                />
              </label>
              <ul className="space-y-1.5">
                {rows.map((r, i) => (
                  <li key={i} className="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-2 flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={r.on}
                      onChange={(e) => setRows((rs) => rs!.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))}
                      aria-label={`Buat diagram ${r.title}`}
                    />
                    <input
                      value={r.title}
                      onChange={(e) => setRows((rs) => rs!.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                      className="flex-1 min-w-0 bg-transparent text-xs font-medium text-neutral-900 dark:text-white outline-none border-b border-transparent focus:border-neutral-300"
                    />
                    <span className="text-[10px] text-neutral-400 tabular-nums shrink-0">{r.words} kata</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {job && counts && (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-300">
                  <span>
                    {running
                      ? counts.current
                        ? `Membuat "${counts.current.title}"`
                        : 'Menyiapkan…'
                      : job.status === 'cancelled'
                        ? 'Impor dihentikan.'
                        : 'Impor selesai.'}
                  </span>
                  <span className="tabular-nums">
                    {counts.done}/{counts.total} selesai{counts.failed ? ` · ${counts.failed} gagal` : ''}
                    {running ? ` · sisa ${formatDuration(remainingSeconds(job, jobs))}` : ''}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                  <div className="h-full bg-neutral-900 dark:bg-white transition-all" style={{ width: `${((counts.done + counts.failed) / Math.max(1, counts.total)) * 100}%` }} />
                </div>
                {running && <p className="text-[11px] text-neutral-500">Berjalan di server. Jendela ini boleh ditutup; buka lagi dari penanda progres di dashboard.</p>}
              </div>
              <ul className="space-y-1.5">
                {job.rows.map((r, i) => (
                  <li key={i} className="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-2 flex items-center gap-2">
                    <span className="flex-1 min-w-0 truncate font-medium text-neutral-900 dark:text-white">{r.title}</span>
                    <span className="text-[10px] text-neutral-400 tabular-nums shrink-0">{r.words} kata</span>
                    <span className="w-44 shrink-0 text-right text-[11px]">
                      {r.state === 'queued' && <span className="text-neutral-400">menunggu</span>}
                      {r.state === 'busy' && (
                        <span className="inline-flex items-center gap-1 text-neutral-500">
                          <Loader2 size={11} className="animate-spin" /> membuat
                        </span>
                      )}
                      {r.state === 'ok' && r.diagramId && (
                        // A new tab: opening a diagram must not close this window or the dashboard.
                        <a href={`/tools?id=${encodeURIComponent(r.diagramId)}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 underline underline-offset-2">
                          <CheckCircle2 size={11} /> {r.elements} elemen <ExternalLink size={9} />
                        </a>
                      )}
                      {r.state === 'error' && (
                        <span className="text-rose-600 truncate inline-block max-w-full" title={r.error}>
                          {r.error || 'Gagal'}
                        </span>
                      )}
                      {r.state === 'cancelled' && (
                        <span className="inline-flex items-center gap-1 text-neutral-400">
                          <MinusCircle size={11} /> dihentikan
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {(rows || job) && (
          <div className="px-5 py-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
            <span className="flex-1 min-w-0 text-[11px] text-neutral-500 truncate">
              {folder ? `Disimpan di folder "${folder.name}".` : ''}
            </span>
            {job && folder && counts!.done > 0 && (
              <button
                onClick={() => {
                  setActiveView(`folder:${folder.id}`);
                  onClose();
                }}
                className="text-[11px] px-3 py-1.5 rounded-full border border-neutral-300 dark:border-neutral-600 inline-flex items-center gap-1"
              >
                <FolderOpen size={12} /> Buka folder
              </button>
            )}
            {job ? (
              running ? (
                <>
                  <button onClick={() => void cancelBookImport(job.id)} className="text-[11px] px-3 py-1.5 rounded-full border border-neutral-300 dark:border-neutral-600">
                    Hentikan
                  </button>
                  <button onClick={onClose} className="text-[11px] px-3 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium">
                    Lanjut di latar belakang
                  </button>
                </>
              ) : (
                <button onClick={onClose} className="text-[11px] px-3 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium">
                  Tutup
                </button>
              )
            ) : (
              <button
                onClick={start}
                disabled={!chosenCount || starting}
                className="text-[11px] px-3 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium disabled:opacity-40 inline-flex items-center gap-1"
              >
                {starting && <Loader2 size={11} className="animate-spin" />} Buat {chosenCount} diagram
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
