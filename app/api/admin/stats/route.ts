import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessConfigStatus } from '@/lib/server/flowlessConfig';
import { requireUser } from '@/lib/auth/session';
import { backendFetch } from '@/lib/server/backendProxy';

export async function GET(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;

  const [page, all] = await Promise.all([
    backendFetch('/api/v1/users/?page=1', { token: auth.token, timeoutMs: 8000 }),
    backendFetch('/api/v1/users/all', { token: auth.token, timeoutMs: 8000 }),
  ]);

  const recent: any[] = page.ok && Array.isArray(page.data?.users) ? page.data.users : [];
  // Prefer the full list for exact counts; fall back to the first page.
  const counted: any[] = all.ok && Array.isArray(all.data?.users) ? all.data.users : recent;
  const total = all.ok ? counted.length : typeof page.data?.total === 'number' ? page.data.total : recent.length;
  const countRole = (role: string) => counted.filter((u) => u.role === role).length;

  const aiStatus = await getFlowlessConfigStatus();

  return NextResponse.json({
    stats: {
      totalUsers: total,
      adminCount: countRole('admin'),
      userCount: countRole('user'),
      pendingCount: countRole('pending'),
      aiConfigured: aiStatus.configured,
      aiModelId: aiStatus.modelId,
      aiSource: aiStatus.source,
    },
    recentUsers: recent.slice(0, 5),
  });
}
