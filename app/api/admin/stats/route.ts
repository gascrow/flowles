import { NextRequest, NextResponse } from 'next/server';
import { getFlowlessBaseUrl, getFlowlessConfigStatus } from '@/lib/server/flowlessConfig';
import { getTokenFromRequest, fetchCurrentUser } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const currentUser = await fetchCurrentUser(token);
  if (!currentUser || currentUser.role !== 'admin') {
    return NextResponse.json({ error: 'Akses ditolak. Khusus Administrator.' }, { status: 403 });
  }

  const base = getFlowlessBaseUrl().replace(/\/$/, '');
  let users: any[] = [];
  let total = 0;

  try {
    const upstream = await fetch(`${base}/api/v1/users/?page=1`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(8000),
    });

    if (upstream.ok) {
      const data = await upstream.json();
      users = Array.isArray(data?.users) ? data.users : [];
      total = typeof data?.total === 'number' ? data.total : users.length;
    }
  } catch {
    // fallback
  }

  // Also query users/all if available to compute exact breakdown
  let adminCount = 0;
  let userCount = 0;
  let pendingCount = 0;

  try {
    const allRes = await fetch(`${base}/api/v1/users/all`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(8000),
    });

    if (allRes.ok) {
      const allData = await allRes.json();
      const allUsers = Array.isArray(allData?.users) ? allData.users : [];
      total = allUsers.length;
      allUsers.forEach((u: any) => {
        if (u.role === 'admin') adminCount++;
        else if (u.role === 'user') userCount++;
        else if (u.role === 'pending') pendingCount++;
      });
    } else {
      users.forEach((u: any) => {
        if (u.role === 'admin') adminCount++;
        else if (u.role === 'user') userCount++;
        else if (u.role === 'pending') pendingCount++;
      });
    }
  } catch {
    users.forEach((u: any) => {
      if (u.role === 'admin') adminCount++;
      else if (u.role === 'user') userCount++;
      else if (u.role === 'pending') pendingCount++;
    });
  }

  const aiStatus = await getFlowlessConfigStatus();

  return NextResponse.json({
    stats: {
      totalUsers: total,
      adminCount,
      userCount,
      pendingCount,
      aiConfigured: aiStatus.configured,
      aiModelId: aiStatus.modelId,
      aiSource: aiStatus.source,
    },
    recentUsers: users.slice(0, 5),
  });
}

