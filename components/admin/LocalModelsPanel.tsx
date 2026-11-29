'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Trash2, Power, PowerOff, Loader2, CheckCircle2, AlertCircle, RefreshCw, HardDrive, X } from 'lucide-react';

interface LocalModel {
  name: string;
  size: number;
  parameters: string;
  quantization: string;
}
interface Status {
  reachable: boolean;
  enabled: boolean;
  url: string;
  version?: string;
  error?: string;
  models: LocalModel[];
  running: Array<{ name: string; size: number; sizeVram: number; expiresAt: string }>;
  suggested: Array<{ name: string; size: string; ram: string; note: string }>;
}
type Pull = { model: string; status: string; completed: number; total: number; error?: string; done?: boolean };

const gb = (bytes: number) => `${(bytes / 1e9).toFixed(1).replace('.', ',')} GB`;
const btn =
  'h-8 px-3 rounded-full border border-neutral-200 dark:border-neutral-700 text-[11px] font-medium inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50';

/**
 * Manage the on-premise (Ollama) server from the admin dashboard: download a model with live progress,
 * load it into memory or release it, and remove it. Starting the Ollama program itself stays with the
 * server's service manager; the panel shows the command when the server is not running.
 */
export function LocalModelsPanel({ onChanged }: { onChanged?: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [pull, setPull] = useState<Pull | null>(null);
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/ollama', { cache: 'no-store' });
      setStatus(await res.json());
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [load]);

  const action = async (model: string, kind: 'delete' | 'load' | 'unload') => {
    setBusy((b) => ({ ...b, [model]: kind }));
    setMessage(null);
    try {
      const res = await fetch('/api/admin/ollama', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: kind, model }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal.');
      setMessage({
        ok: true,
        text: kind === 'delete' ? `${model} dihapus dari server.` : kind === 'load' ? `${model} dimuat ke memori (siap 30 menit).` : `${model} dikeluarkan dari memori.`,
      });
      if (kind === 'delete') onChanged?.();
      await load();
    } catch (err: any) {
      setMessage({ ok: false, text: `${model}: ${err.message}` });
    } finally {
      setBusy((b) => {
        const next = { ...b };
        delete next[model];
        return next;
      });
      setConfirmDelete(null);
    }
  };

  const startPull = async (model: string) => {
    const target = model.trim();
    if (!target || pull?.done === false) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setPull({ model: target, status: 'menghubungi server', completed: 0, total: 0, done: false });
    setMessage(null);
    try {
      const res = await fetch('/api/admin/ollama', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'pull', model: target }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Unduhan ditolak.');
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let failed = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const ev = JSON.parse(line);
            if (ev.error) failed = ev.error;
            setPull((p) => (p ? { ...p, status: ev.status || p.status, completed: ev.completed ?? p.completed, total: ev.total ?? p.total } : p));
          } catch {
            // partial line
          }
        }
      }
      if (failed) throw new Error(failed);
      setPull((p) => (p ? { ...p, status: 'selesai', done: true } : p));
      setName('');
      onChanged?.();
      await load();
    } catch (err: any) {
      const aborted = err?.name === 'AbortError';
      setPull((p) => (p ? { ...p, done: true, error: aborted ? 'Unduhan dibatalkan.' : err.message } : p));
    }
  };

  const running = new Set((status?.running || []).map((m) => m.name));
  const installed = new Set((status?.models || []).map((m) => m.name));
  const pct = pull && pull.total ? Math.min(100, Math.round((pull.completed / pull.total) * 100)) : 0;
  const pulling = pull && !pull.done;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Model lokal di server</p>
        <button onClick={load} disabled={loading} className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white" aria-label="Muat ulang model lokal">
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {status && !status.reachable && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-[11px] text-amber-800 dark:text-amber-200 space-y-1.5">
          <p className="font-medium">Server Ollama tidak berjalan{status.url ? ` di ${status.url}` : ''}.</p>
          <p>
            Nyalakan di server: <span className="font-mono">ollama serve</span>, atau sebagai layanan:{' '}
            <span className="font-mono">systemctl start ollama</span> (Linux) / <span className="font-mono">brew services start ollama</span> (macOS). Lalu klik muat
            ulang.
          </p>
        </div>
      )}

      {status?.reachable && (
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
          <CheckCircle2 size={12} className="text-emerald-600" /> Ollama {status.version} berjalan di <span className="font-mono">{status.url}</span>
          {!status.enabled && <span className="text-amber-700 dark:text-amber-300">· koneksi on-premise belum diaktifkan</span>}
        </p>
      )}

      {status?.reachable && (
        <ul className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800">
          {status.models.length === 0 && <li className="px-3 py-2.5 text-[11px] text-neutral-500">Belum ada model. Unduh salah satu di bawah.</li>}
          {status.models.map((m) => (
            <li key={m.name} className="px-3 py-2 flex flex-wrap items-center gap-2">
              <HardDrive size={13} className="text-neutral-400" />
              <span className="text-xs font-mono text-neutral-900 dark:text-neutral-100">{m.name}</span>
              <span className="text-[10px] text-neutral-500">
                {[m.parameters, m.quantization, gb(m.size)].filter(Boolean).join(' · ')}
              </span>
              {running.has(m.name) && <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-[10px] text-emerald-700 dark:text-emerald-300">di memori</span>}
              <span className="flex-1" />
              {confirmDelete === m.name ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-rose-700 dark:text-rose-300">
                  Hapus permanen dari server?
                  <button onClick={() => action(m.name, 'delete')} className="px-2 py-1 rounded-full bg-rose-600 text-white font-medium">
                    Hapus
                  </button>
                  <button onClick={() => setConfirmDelete(null)} className="px-2 py-1 rounded-full border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200">
                    Batal
                  </button>
                </span>
              ) : busy[m.name] ? (
                <span className="text-[11px] text-neutral-500 inline-flex items-center gap-1">
                  <Loader2 size={11} className="animate-spin" /> {busy[m.name] === 'load' ? 'memuat' : busy[m.name] === 'unload' ? 'mengeluarkan' : 'menghapus'}
                </span>
              ) : (
                <>
                  {running.has(m.name) ? (
                    <button onClick={() => action(m.name, 'unload')} className={btn} title="Lepaskan dari RAM/GPU">
                      <PowerOff size={11} /> Keluarkan
                    </button>
                  ) : (
                    <button onClick={() => action(m.name, 'load')} className={btn} title="Muat ke RAM/GPU supaya permintaan pertama tidak lambat">
                      <Power size={11} /> Muat
                    </button>
                  )}
                  <button onClick={() => setConfirmDelete(m.name)} className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600" aria-label={`Hapus ${m.name}`} title="Hapus model">
                    <Trash2 size={12} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {status?.reachable && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && startPull(name)}
              placeholder="Nama model, misalnya qwen2.5:7b"
              className="flex-1 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs font-mono outline-none focus:border-neutral-500"
              disabled={Boolean(pulling)}
            />
            <button onClick={() => startPull(name)} disabled={!name.trim() || Boolean(pulling)} className={btn}>
              <Download size={11} /> Unduh
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {status.suggested
              .filter((s) => !installed.has(s.name))
              .map((s) => (
                <button
                  key={s.name}
                  onClick={() => startPull(s.name)}
                  disabled={Boolean(pulling)}
                  title={`${s.note} Ukuran ${s.size}.`}
                  className="px-2 py-1 rounded-full border border-dashed border-neutral-300 dark:border-neutral-600 text-[10px] text-neutral-700 dark:text-neutral-300 hover:border-neutral-500 disabled:opacity-50"
                >
                  <span className="font-mono">{s.name}</span> · {s.ram}
                </button>
              ))}
          </div>
        </div>
      )}

      {pull && (
        <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/60 p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-[11px]">
            {pull.error ? <AlertCircle size={12} className="text-rose-600" /> : pull.done ? <CheckCircle2 size={12} className="text-emerald-600" /> : <Loader2 size={12} className="animate-spin text-neutral-500" />}
            <span className="font-mono text-neutral-900 dark:text-neutral-100">{pull.model}</span>
            <span className="text-neutral-500 truncate">{pull.error || pull.status}</span>
            <span className="flex-1" />
            {pull.total > 0 && !pull.done && (
              <span className="tabular-nums text-neutral-600 dark:text-neutral-300">
                {gb(pull.completed)} / {gb(pull.total)} · {pct}%
              </span>
            )}
            {pulling ? (
              <button onClick={() => abortRef.current?.abort()} className="p-1 text-neutral-500 hover:text-rose-600" aria-label="Batalkan unduhan">
                <X size={12} />
              </button>
            ) : (
              <button onClick={() => setPull(null)} className="p-1 text-neutral-400 hover:text-neutral-800 dark:hover:text-white" aria-label="Tutup">
                <X size={12} />
              </button>
            )}
          </div>
          {!pull.done && (
            <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pull.total ? pct : 4}%` }} />
            </div>
          )}
        </div>
      )}

      {message && (
        <p className={`text-[11px] flex items-center gap-1.5 ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
          {message.ok ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />} {message.text}
        </p>
      )}
    </div>
  );
}
