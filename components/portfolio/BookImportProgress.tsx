'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Loader2, CheckCircle2, X } from 'lucide-react';
import { BookImportModal } from '@/components/portfolio/BookImportModal';
import { useWorkspace } from '@/components/dashboard/WorkspaceContext';
import { dismissBookImport, formatDuration, jobCounts, remainingSeconds, useBookJobs } from '@/lib/client/bookJobs';

/**
 * Book imports running in the background, shown above the dashboard content wherever the user is: what
 * is being made, how far it got, and a way back to the full list. A finished import stays until it is
 * dismissed, with a link to its folder.
 */
export const BookImportProgress: React.FC = () => {
  const jobs = useBookJobs();
  const { folders, setActiveView, refreshFiles } = useWorkspace();
  const [openId, setOpenId] = useState<string | null>(null);

  // Keep the file list current while diagrams are being saved.
  const doneTotal = jobs.reduce((n, j) => n + jobCounts(j).done, 0);
  useEffect(() => {
    if (doneTotal) refreshFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneTotal]);

  if (!jobs.length && !openId) return null;
  return (
    <>
      {jobs.length > 0 && (
        <div className="px-4 sm:px-8 pt-3 space-y-2">
          {jobs.map((job) => {
            const c = jobCounts(job);
            const running = job.status === 'running';
            const folder = job.folderId ? folders.find((f) => f.id === job.folderId) : null;
            const pct = ((c.done + c.failed) / Math.max(1, c.total)) * 100;
            return (
              <div key={job.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3.5 py-2.5 text-sm">
                <div className="flex items-center gap-2.5">
                  {running ? <Loader2 size={14} className="animate-spin text-neutral-500 shrink-0" /> : c.done ? <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> : <BookOpen size={14} className="text-neutral-400 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-neutral-900 dark:text-white truncate">
                      {running ? 'Mengimpor' : job.status === 'cancelled' ? 'Impor dihentikan' : 'Impor selesai'}: {job.bookName}
                    </p>
                    <p className="text-xs text-neutral-500 truncate">
                      {c.done}/{c.total} diagram{c.failed ? ` · ${c.failed} gagal` : ''}
                      {running ? ` · sisa ${formatDuration(remainingSeconds(job, jobs))}` : ''}
                      {running && c.current ? ` · membuat "${c.current.title}"` : ''}
                    </p>
                  </div>
                  <button onClick={() => setOpenId(job.id)} className="h-7 px-2.5 rounded-full border border-neutral-200 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 shrink-0">
                    Lihat progres
                  </button>
                  {folder && c.done > 0 && (
                    <button onClick={() => setActiveView(`folder:${folder.id}`)} className="h-7 px-2.5 rounded-full border border-neutral-200 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 shrink-0 hidden sm:inline-flex items-center">
                      Buka folder
                    </button>
                  )}
                  {!running && (
                    <button onClick={() => void dismissBookImport(job.id)} aria-label="Sembunyikan" className="p-1 rounded-full text-neutral-400 hover:text-neutral-800 dark:hover:text-white shrink-0">
                      <X size={14} />
                    </button>
                  )}
                </div>
                {running && (
                  <div className="mt-2 h-1 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div className="h-full bg-neutral-900 dark:bg-white transition-all" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {openId && <BookImportModal jobId={openId} onClose={() => setOpenId(null)} />}
    </>
  );
};
