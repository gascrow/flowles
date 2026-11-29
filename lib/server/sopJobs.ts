import { randomUUID } from 'node:crypto';
import { SopPrivacyError } from './sopPrivacy';
import { processSopUpload, type SopUploadProgress, type SopUploadResult } from './sopUpload';

/**
 * Background SOP upload jobs. A large scanned book can take many minutes to OCR, longer than one request may
 * stay open, so the upload returns a job id at once and the client polls for progress and the result.
 *
 * Jobs live in this server process (the app runs as one long-lived Node server) and are kept for a while
 * after they finish so the client can collect the result. Two run at a time; the rest wait in order.
 */
export type SopJobState = {
  id: string;
  userId: string;
  status: 'queued' | 'running' | 'done' | 'error';
  progress: SopUploadProgress | null;
  result?: SopUploadResult;
  error?: { message: string; status: number };
  createdAt: number;
  finishedAt?: number;
};

const MAX_RUNNING = 2;
const MAX_QUEUED_PER_USER = 5;
const KEEP_FINISHED_MS = 30 * 60_000;

type Store = { jobs: Map<string, SopJobState>; queue: Array<() => Promise<void>>; running: number };
// Kept on globalThis so a dev-server reload of this module does not lose running jobs.
const store: Store = ((globalThis as { __flowlesSopJobs?: Store }).__flowlesSopJobs ??= {
  jobs: new Map(),
  queue: [],
  running: 0,
});

function prune() {
  const now = Date.now();
  for (const [id, job] of store.jobs) {
    if (job.finishedAt && now - job.finishedAt > KEEP_FINISHED_MS) store.jobs.delete(id);
  }
}

function pump() {
  while (store.running < MAX_RUNNING && store.queue.length) {
    const next = store.queue.shift()!;
    store.running += 1;
    void next().finally(() => {
      store.running -= 1;
      pump();
    });
  }
}

/** Queues an upload for background processing and returns its job id. */
export function startSopJob(input: {
  userId: string;
  token: string;
  bytes: Buffer;
  ext: string;
  size: number;
  knowledgeId?: string | null;
}): SopJobState {
  prune();
  const pending = [...store.jobs.values()].filter((j) => j.userId === input.userId && (j.status === 'queued' || j.status === 'running'));
  if (pending.length >= MAX_QUEUED_PER_USER) {
    throw new SopPrivacyError(429, 'Masih ada beberapa dokumen yang sedang diproses. Tunggu hingga selesai.');
  }
  const job: SopJobState = { id: randomUUID(), userId: input.userId, status: 'queued', progress: null, createdAt: Date.now() };
  store.jobs.set(job.id, job);
  store.queue.push(async () => {
    job.status = 'running';
    try {
      job.result = await processSopUpload({
        bytes: input.bytes,
        ext: input.ext,
        size: input.size,
        knowledgeId: input.knowledgeId,
        token: input.token,
        background: true,
        onProgress: (progress) => {
          job.progress = progress;
        },
      });
      job.status = 'done';
    } catch (error) {
      job.status = 'error';
      job.error = error instanceof SopPrivacyError
        ? { message: error.message, status: error.status }
        : { message: 'Gagal mengunggah berkas SOP.', status: 500 };
    } finally {
      job.finishedAt = Date.now();
    }
  });
  pump();
  return job;
}

/** The job if it exists and belongs to this user. */
export function getSopJob(id: string, userId: string): SopJobState | null {
  prune();
  const job = store.jobs.get(id);
  return job && job.userId === userId ? job : null;
}

/** Position in the waiting line (1 = next), or 0 when the job is not waiting. */
export function queuePosition(id: string): number {
  const waiting = [...store.jobs.values()].filter((j) => j.status === 'queued').sort((a, b) => a.createdAt - b.createdAt);
  return waiting.findIndex((j) => j.id === id) + 1;
}
