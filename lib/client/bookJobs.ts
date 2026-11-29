'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * Client view of the background book imports (see lib/server/bookJobs.ts). One shared store polls the
 * server while an import runs, so the import window, the dashboard progress pill and the file list all
 * show the same progress, and the import keeps going when the window is closed.
 */
export type BookRowState = 'queued' | 'busy' | 'ok' | 'error' | 'cancelled';
export interface BookJobRow {
  title: string;
  words: number;
  state: BookRowState;
  diagramId?: string;
  elements?: number;
  error?: string;
  startedAt?: number;
  finishedAt?: number;
}
export interface BookJob {
  id: string;
  bookName: string;
  folderId: string | null;
  status: 'running' | 'done' | 'cancelled';
  rows: BookJobRow[];
  createdAt: number;
  finishedAt?: number;
}

const POLL_RUNNING_MS = 3000;

let jobs: BookJob[] = [];
let loaded = false;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
let inFlight: Promise<void> | null = null;

const emit = () => listeners.forEach((l) => l());

async function fetchJobs() {
  try {
    const res = await fetch('/api/book-jobs', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    jobs = Array.isArray(data.jobs) ? data.jobs : [];
    loaded = true;
    emit();
  } catch {
    // Offline or signed out: keep the last known state.
  }
}

/** Refreshes now and keeps polling while an import is running. */
export function refreshBookJobs(): Promise<void> {
  if (!inFlight) {
    inFlight = fetchJobs().finally(() => {
      inFlight = null;
      schedule();
    });
  }
  return inFlight;
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (listeners.size && jobs.some((j) => j.status === 'running')) timer = setTimeout(refreshBookJobs, POLL_RUNNING_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) schedule();
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

const EMPTY: BookJob[] = [];

/** All of this user's recent book imports, kept up to date while one runs. */
export function useBookJobs(): BookJob[] {
  const value = useSyncExternalStore(subscribe, () => jobs, () => EMPTY);
  useEffect(() => {
    if (!loaded) void refreshBookJobs();
  }, []);
  return value;
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : `Permintaan gagal (${res.status}).`);
  return data;
}

export async function startBookImport(input: {
  bookName: string;
  folderId: string | null;
  teamId: string | null;
  rows: Array<{ title: string; text: string }>;
}): Promise<BookJob> {
  const data = await post('/api/book-jobs', input);
  jobs = [data.job, ...jobs.filter((j) => j.id !== data.job.id)];
  emit();
  schedule();
  return data.job;
}

export async function cancelBookImport(id: string) {
  await post(`/api/book-jobs/${encodeURIComponent(id)}`, { action: 'cancel' });
  await refreshBookJobs();
}

export async function dismissBookImport(id: string) {
  jobs = jobs.filter((j) => j.id !== id);
  emit();
  await post(`/api/book-jobs/${encodeURIComponent(id)}`, { action: 'dismiss' }).catch(() => undefined);
}

export const jobCounts = (job: BookJob) => ({
  done: job.rows.filter((r) => r.state === 'ok').length,
  failed: job.rows.filter((r) => r.state === 'error').length,
  total: job.rows.length,
  current: job.rows.find((r) => r.state === 'busy'),
});

/** Seconds per procedure before any import has been measured (the model usually takes 30–90 s). */
export const DEFAULT_SECONDS_PER_PROCEDURE = 60;

/** Measured seconds per procedure: this job's finished procedures, else all recent imports, else null. */
export function secondsPerProcedure(job: BookJob | null, all: BookJob[]): number | null {
  const timed = (j: BookJob) => j.rows.filter((r) => (r.state === 'ok' || r.state === 'error') && r.startedAt && r.finishedAt);
  const rows = job && timed(job).length ? timed(job) : all.flatMap(timed);
  if (!rows.length) return null;
  return rows.reduce((n, r) => n + (r.finishedAt! - r.startedAt!), 0) / rows.length / 1000;
}

/** Seconds left in a running import: the procedures still waiting, plus what is left of the current one. */
export function remainingSeconds(job: BookJob, all: BookJob[], now = Date.now()): number {
  const per = secondsPerProcedure(job, all) ?? DEFAULT_SECONDS_PER_PROCEDURE;
  const waiting = job.rows.filter((r) => r.state === 'queued').length;
  const busy = job.rows.find((r) => r.state === 'busy');
  const current = busy ? Math.max(per * 0.1, per - (busy.startedAt ? (now - busy.startedAt) / 1000 : 0)) : 0;
  return waiting * per + current;
}

/** "± 12 menit", "± 40 detik", "± 1 jam 5 menit". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `± ${Math.max(5, Math.round(seconds / 5) * 5)} detik`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `± ${minutes} menit`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `± ${h} jam${m ? ` ${m} menit` : ''}`;
}
