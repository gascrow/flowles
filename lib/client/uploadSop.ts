/**
 * Uploads an SOP file to /api/upload-sop and returns the server's JSON (masked `content`, `filename`, ...).
 *
 * PDFs go through a background job: the request returns a job id at once and this helper polls for progress,
 * so a large scanned book is not cut off by the request time limit and the user sees which page is being
 * read. Other formats are small and quick, so they use one plain request.
 */

type JobProgress = { stage: 'reading' | 'ocr' | 'privacy' | 'indexing'; done: number; total: number } | null;

export type SopUploadProgress = {
  /** One short line for the UI, e.g. "Membaca teks halaman 12 dari 80". */
  label: string;
  /** 0..1 when the stage has a page count, otherwise undefined. */
  ratio?: number;
};

const POLL_MS = 1000;

function describe(status: string, progress: JobProgress, position?: number): SopUploadProgress {
  if (status === 'queued') return { label: position && position > 1 ? `Menunggu giliran (antrean ke-${position})` : 'Menunggu giliran' };
  if (!progress) return { label: 'Memulai pembacaan dokumen' };
  switch (progress.stage) {
    case 'reading':
      return { label: `Membaca ${progress.total} halaman` };
    case 'ocr':
      return {
        label: `Membaca teks halaman pindai ${Math.min(progress.done + 1, progress.total)} dari ${progress.total}`,
        ratio: progress.total ? progress.done / progress.total : undefined,
      };
    case 'privacy':
      return { label: 'Menyamarkan data pribadi' };
    case 'indexing':
      return { label: 'Menyimpan ke Knowledge' };
  }
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });

export async function uploadSopFile(file: File, opts: { knowledgeId?: string; onProgress?: (p: SopUploadProgress) => void; signal?: AbortSignal } = {}): Promise<any> {
  const { knowledgeId, onProgress, signal } = opts;
  const form = new FormData();
  form.append('file', file);
  if (knowledgeId) form.append('knowledgeId', knowledgeId);
  const isPdf = /\.pdf$/i.test(file.name);
  if (isPdf) form.append('mode', 'job');

  onProgress?.({ label: 'Mengunggah berkas' });
  const res = await fetch('/api/upload-sop', { method: 'POST', body: form, signal });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : `Unggah gagal (${res.status}).`);
  if (!isPdf || typeof json.jobId !== 'string') return json;

  for (;;) {
    await sleep(POLL_MS, signal);
    const poll = await fetch(`/api/upload-sop/jobs/${encodeURIComponent(json.jobId)}`, { cache: 'no-store', signal });
    const state = await poll.json().catch(() => ({}));
    if (!poll.ok) throw new Error(typeof state.error === 'string' ? state.error : `Status unggah tidak tersedia (${poll.status}).`);
    if (state.status === 'done') return state.result;
    if (state.status === 'error') throw new Error(typeof state.error === 'string' ? state.error : 'Gagal mengunggah berkas SOP.');
    onProgress?.(describe(state.status, state.progress ?? null, state.position));
  }
}
