'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, UserPlus, Cpu, AlertTriangle, Info, CheckCheck, Loader2 } from 'lucide-react';
import type { AdminNotification } from '@/lib/server/adminNotifications';

const SEEN_KEY = 'flowles.adminNotificationsSeenAt';
const POLL_MS = 60_000;

function readSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

function relativeTime(at: number): string {
  if (!at) return 'sekarang';
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 60) return 'baru saja';
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  return `${Math.floor(s / 86400)} hari lalu`;
}

/** Items that need action stay counted until resolved; AI events count until marked as read. */
const needsAction = (n: AdminNotification) => n.at === 0 || n.kind === 'pending-user';

export const NotificationBell: React.FC = () => {
  const router = useRouter();
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [seenAt, setSeenAt] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/notifications');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat notifikasi.');
      setItems(json.notifications || []);
      setError('');
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat notifikasi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSeenAt(readSeen());
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const unread = items.filter((n) => needsAction(n) || n.at > seenAt).length;

  const markRead = () => {
    const now = Date.now();
    setSeenAt(now);
    try {
      localStorage.setItem(SEEN_KEY, String(now));
    } catch {
      // storage blocked: read state lasts for this page view
    }
  };

  const icon = (n: AdminNotification) => {
    if (n.kind === 'pending-user') return <UserPlus size={15} className="text-blue-600 dark:text-blue-400" />;
    if (n.kind === 'ai-not-configured') return <Cpu size={15} className="text-amber-600" />;
    if (n.severity === 'warning') return <AlertTriangle size={15} className="text-amber-600" />;
    return <Info size={15} className="text-sky-600" />;
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
        className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 transition-colors"
        title="Notifikasi"
        aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
        aria-expanded={open}
      >
        <Bell size={17} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[340px] max-w-[calc(100vw-24px)] rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
            <p className="text-sm font-semibold text-neutral-900 dark:text-white">Notifikasi</p>
            <button
              onClick={markRead}
              className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white flex items-center gap-1"
            >
              <CheckCheck size={13} /> Tandai sudah dibaca
            </button>
          </div>

          <div className="max-h-[60vh] overflow-y-auto">
            {loading ? (
              <p className="p-6 text-center text-xs text-neutral-500 flex items-center justify-center gap-1.5">
                <Loader2 size={13} className="animate-spin" /> Memuat...
              </p>
            ) : error ? (
              <p className="p-6 text-center text-xs text-rose-600">{error}</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-neutral-500">Tidak ada notifikasi. Semua berjalan normal.</p>
            ) : (
              items.map((n) => {
                const isNew = needsAction(n) || n.at > seenAt;
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      setOpen(false);
                      router.push(n.href);
                    }}
                    className={`w-full text-left px-4 py-3 border-b last:border-b-0 border-neutral-100 dark:border-neutral-800 flex gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 ${
                      isNew ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                    }`}
                  >
                    <span className="mt-0.5 flex-shrink-0">{icon(n)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-neutral-900 dark:text-white">{n.title}</span>
                        <span className="text-[10px] text-neutral-400 whitespace-nowrap">{relativeTime(n.at)}</span>
                      </span>
                      <span className="block text-[11px] text-neutral-600 dark:text-neutral-300 mt-0.5 leading-relaxed break-words">
                        {n.message}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <p className="px-4 py-2 text-[10px] text-neutral-400 border-t border-neutral-100 dark:border-neutral-800">
            Kejadian AI dihitung sejak server dijalankan (24 jam terakhir).
          </p>
        </div>
      )}
    </div>
  );
};
