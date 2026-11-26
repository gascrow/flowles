import type { AiEvent } from './aiEvents';

export interface AdminNotification {
  id: string;
  kind: 'pending-user' | 'ai-not-configured' | 'ai-exhausted' | 'ai-fallback' | 'ai-failed' | 'ai-unavailable';
  severity: 'action' | 'warning' | 'info';
  title: string;
  message: string;
  /** Page where the admin can act on it. */
  href: string;
  /** Epoch ms; 0 for standing conditions (shown until resolved). */
  at: number;
}

interface PendingUser {
  id: string;
  name?: string;
  email?: string;
  created_at?: number;
}

/** Backend timestamps are epoch seconds; tolerate milliseconds too. */
const toMs = (t?: number) => (typeof t === 'number' && t > 0 ? (t < 1e12 ? t * 1000 : t) : 0);

/**
 * Admin notifications from real system state: accounts waiting for approval, the AI configuration,
 * and AI events (quota exhausted, fallback model used, every model failing) grouped per model.
 * Newest first; standing conditions first of all.
 */
export function buildAdminNotifications(input: {
  pendingUsers: PendingUser[];
  aiConfigured: boolean;
  aiEvents: AiEvent[];
}): AdminNotification[] {
  const items: AdminNotification[] = [];

  if (!input.aiConfigured) {
    items.push({
      id: 'ai-not-configured',
      kind: 'ai-not-configured',
      severity: 'warning',
      title: 'Model AI belum dikonfigurasi',
      message: 'Pengguna hanya mendapat parser lokal tanpa AI. Buka Koneksi AI, klik Hubungkan layanan, lalu pilih model.',
      href: '/admin/ai',
      at: 0,
    });
  }

  for (const u of input.pendingUsers) {
    items.push({
      id: `pending-${u.id}`,
      kind: 'pending-user',
      severity: 'action',
      title: 'Akun baru menunggu persetujuan',
      message: `${u.name || u.email || 'Pengguna baru'}${u.email && u.name ? ` (${u.email})` : ''} belum bisa memakai Flowles.`,
      href: '/admin/users',
      at: toMs(u.created_at),
    });
  }

  // One notification per (kind, model): the latest occurrence, with a count.
  const groups = new Map<string, { latest: AiEvent; count: number }>();
  for (const e of input.aiEvents) {
    const key = `${e.kind}|${e.model}`;
    const g = groups.get(key);
    if (!g) groups.set(key, { latest: e, count: 1 });
    else {
      g.count++;
      if (e.at > g.latest.at) g.latest = e;
    }
  }
  const text: Record<AiEvent['kind'], { kind: AdminNotification['kind']; severity: AdminNotification['severity']; title: (m: string) => string }> = {
    exhausted: { kind: 'ai-exhausted', severity: 'warning', title: (m) => `Kuota model ${m} habis` },
    fallback: { kind: 'ai-fallback', severity: 'info', title: (m) => `Model cadangan ${m} dipakai` },
    failed: { kind: 'ai-failed', severity: 'warning', title: (m) => `Model ${m} gagal menjawab` },
    unavailable: { kind: 'ai-unavailable', severity: 'warning', title: () => 'Semua model AI tidak tersedia' },
  };
  for (const { latest, count } of Array.from(groups.values())) {
    const t = text[latest.kind];
    const short = latest.model.replace(/^models\//, '');
    items.push({
      id: `ai-${latest.kind}-${latest.model}-${latest.at}`,
      kind: t.kind,
      severity: t.severity,
      title: t.title(short),
      message:
        latest.kind === 'unavailable'
          ? `Pengguna mendapat parser lokal tanpa AI${count > 1 ? ` (${count} kali)` : ''}. Tambah kuota atau isi FLOWLESS_FALLBACK_MODELS.`
          : `${latest.detail}${count > 1 ? ` (${count} kali)` : ''}`,
      href: '/admin/ai',
      at: latest.at,
    });
  }

  return items.sort((a, b) => (a.at === 0 ? -1 : b.at === 0 ? 1 : b.at - a.at));
}
