import { randomUUID } from 'node:crypto';
import { PipelineLog } from '@/lib/ai/pipelineLog';
import { generateBpmnXml } from '@/lib/bpmn/xmlGenerator';
import { toPayload } from '@/lib/api/diagrams';
import { backendFetch } from '@/lib/server/backendProxy';
import { generateProcess } from '@/lib/server/generateProcess';

/**
 * Background book imports. One SOP book becomes many diagrams, one model call each (30–90 s), so a
 * 35-procedure book takes half an hour: longer than anyone keeps one page open. The job runs in this
 * server process, saves every diagram as soon as it is made, and the client only polls for progress, so
 * closing the window or opening a finished diagram does not stop it.
 *
 * Jobs live in memory: a server restart ends a running import (the diagrams already saved stay).
 */
export type BookRowState = 'queued' | 'busy' | 'ok' | 'error' | 'cancelled';

export interface BookJobRow {
  title: string;
  words: number;
  state: BookRowState;
  diagramId?: string;
  elements?: number;
  error?: string;
  /** Epoch ms when this procedure started and finished (for the time estimate). */
  startedAt?: number;
  finishedAt?: number;
}

export interface BookJob {
  id: string;
  userId: string;
  bookName: string;
  folderId: string | null;
  status: 'running' | 'done' | 'cancelled';
  rows: BookJobRow[];
  createdAt: number;
  finishedAt?: number;
}

type Internal = BookJob & { texts: string[]; token: string; teamId: string | null; abort: AbortController };
type Store = { jobs: Map<string, Internal> };

const MAX_ROWS = 200;
const MAX_RUNNING_PER_USER = 2;
const KEEP_FINISHED_MS = 6 * 60 * 60_000;

// Kept on globalThis so a dev-server reload of this module does not lose running jobs.
const store: Store = ((globalThis as { __flowlesBookJobs?: Store }).__flowlesBookJobs ??= { jobs: new Map() });

function prune() {
  const now = Date.now();
  for (const [id, job] of store.jobs) if (job.finishedAt && now - job.finishedAt > KEEP_FINISHED_MS) store.jobs.delete(id);
}

/** What the client sees: no token, no texts. */
export function publicJob(job: Internal): BookJob {
  const { id, userId, bookName, folderId, status, rows, createdAt, finishedAt } = job;
  return { id, userId, bookName, folderId, status, rows: rows.map((r) => ({ ...r })), createdAt, finishedAt };
}

export class BookJobError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function startBookJob(input: {
  userId: string;
  token: string;
  teamId: string | null;
  folderId: string | null;
  bookName: string;
  rows: Array<{ title: string; text: string }>;
  options?: Record<string, unknown>;
}): BookJob {
  prune();
  const running = [...store.jobs.values()].filter((j) => j.userId === input.userId && j.status === 'running');
  if (running.length >= MAX_RUNNING_PER_USER) throw new BookJobError(429, 'Masih ada impor buku yang berjalan. Tunggu hingga selesai atau hentikan dulu.');
  const rows = input.rows.filter((r) => r.text.trim()).slice(0, MAX_ROWS);
  if (!rows.length) throw new BookJobError(400, 'Tidak ada prosedur yang dipilih.');
  const job: Internal = {
    id: randomUUID(),
    userId: input.userId,
    bookName: input.bookName.slice(0, 120) || 'Buku SOP',
    folderId: input.folderId,
    status: 'running',
    rows: rows.map((r) => ({ title: r.title.slice(0, 200) || 'SOP', words: r.text.split(/\s+/).filter(Boolean).length, state: 'queued' })),
    texts: rows.map((r) => r.text),
    token: input.token,
    teamId: input.teamId,
    abort: new AbortController(),
    createdAt: Date.now(),
  };
  store.jobs.set(job.id, job);
  void run(job, input.options || {});
  return publicJob(job);
}

async function saveDiagram(job: Internal, i: number, process: any): Promise<string> {
  const id = randomUUID();
  const row = job.rows[i];
  const text = job.texts[i];
  const created = await backendFetch('/api/v1/diagrams/create', {
    method: 'POST',
    token: job.token,
    body: toPayload({
      id,
      teamId: job.teamId,
      folderId: job.folderId,
      title: row.title,
      description: text.slice(0, 140).replace(/\s+/g, ' '),
      // The masked text the diagram was made from, never the raw upload.
      content: process.sopNarrative || '',
      status: 'draft',
      category: 'Buku SOP',
      elementsCount: process.elements.length,
      isStarred: false,
      createdAt: Date.now(),
    }),
  });
  if (!created.ok) throw new Error(typeof created.data?.detail === 'string' ? created.data.detail : 'Gagal menyimpan diagram.');
  const updated = await backendFetch(`/api/v1/diagrams/${encodeURIComponent(id)}/update`, {
    method: 'POST',
    token: job.token,
    body: toPayload({ process, xml: generateBpmnXml(process, { isSwimlane: true }), elementsCount: process.elements.length }),
  });
  if (!updated.ok) throw new Error('Diagram tersimpan tanpa isi model. Buka dan tekan Buat ulang.');
  return id;
}

async function run(job: Internal, options: Record<string, unknown>) {
  for (let i = 0; i < job.rows.length; i += 1) {
    if (job.abort.signal.aborted) break;
    const row = job.rows[i];
    row.state = 'busy';
    row.startedAt = Date.now();
    try {
      const result = await generateProcess({ narrative: job.texts[i], token: job.token, signal: job.abort.signal, body: options }, new PipelineLog());
      const body = result.body as any;
      if (result.status !== 200 || !body?.processData) throw new Error(body?.error || `Gagal (${result.status}).`);
      const process = { ...body.processData, processName: body.processData.processName || row.title };
      row.diagramId = await saveDiagram(job, i, process);
      row.elements = process.elements.length;
      row.state = 'ok';
    } catch (err) {
      row.state = job.abort.signal.aborted ? 'cancelled' : 'error';
      row.error = job.abort.signal.aborted ? 'Dihentikan.' : err instanceof Error ? err.message : 'Gagal.';
    }
    row.finishedAt = Date.now();
  }
  for (const r of job.rows) if (r.state === 'queued') r.state = 'cancelled';
  job.status = job.abort.signal.aborted ? 'cancelled' : 'done';
  job.finishedAt = Date.now();
  job.texts = [];
}

/** The job if it belongs to this user. */
export function getBookJob(id: string, userId: string): BookJob | null {
  prune();
  const job = store.jobs.get(id);
  return job && job.userId === userId ? publicJob(job) : null;
}

/** This user's running jobs and those that finished recently, newest first. */
export function listBookJobs(userId: string): BookJob[] {
  prune();
  return [...store.jobs.values()].filter((j) => j.userId === userId).sort((a, b) => b.createdAt - a.createdAt).map(publicJob);
}

export function cancelBookJob(id: string, userId: string): BookJob | null {
  const job = store.jobs.get(id);
  if (!job || job.userId !== userId) return null;
  job.abort.abort();
  return publicJob(job);
}

/** Hides a finished job from the progress list. */
export function dismissBookJob(id: string, userId: string): boolean {
  const job = store.jobs.get(id);
  if (!job || job.userId !== userId || job.status === 'running') return false;
  store.jobs.delete(id);
  return true;
}
