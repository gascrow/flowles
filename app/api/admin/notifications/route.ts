import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { backendFetch } from '@/lib/server/backendProxy';
import { getFlowlessConfigStatus } from '@/lib/server/flowlessConfig';
import { recentAiEvents } from '@/lib/server/aiEvents';
import { buildAdminNotifications } from '@/lib/server/adminNotifications';

const AI_EVENT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Notifications for the admin bell: pending accounts, AI configuration, AI quota/fallback events. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const [users, ai] = await Promise.all([
    backendFetch('/api/v1/users/all', { token: auth.token, timeoutMs: 8000 }),
    getFlowlessConfigStatus(),
  ]);
  const all: any[] = users.ok && Array.isArray(users.data?.users) ? users.data.users : [];

  const notifications = buildAdminNotifications({
    pendingUsers: all.filter((u) => u.role === 'pending').map((u) => ({ id: u.id, name: u.name, email: u.email, created_at: u.created_at })),
    aiConfigured: ai.configured,
    aiEvents: recentAiEvents(Date.now() - AI_EVENT_WINDOW_MS),
  });
  return NextResponse.json({ notifications, usersAvailable: users.ok });
}
