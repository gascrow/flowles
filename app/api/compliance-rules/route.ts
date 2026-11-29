import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { cleanRule, readOrgRules, writeOrgRules } from '@/lib/server/complianceRules';

export const dynamic = 'force-dynamic';

/** Organisation compliance rules: every signed-in user's SOPs are checked against them. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ rules: await readOrgRules() });
}

/** Replace the rule list (admin only). Invalid rules are rejected with the reason. */
export async function PUT(req: NextRequest) {
  const auth = await requireUser(req, { admin: true });
  if (auth instanceof NextResponse) return auth;
  const body = await req.json().catch(() => ({}));
  if (!Array.isArray(body.rules)) return NextResponse.json({ error: 'Daftar aturan tidak valid.' }, { status: 400 });
  const rules = body.rules.map(cleanRule);
  const bad = rules.findIndex((r: unknown) => !r);
  if (bad >= 0) return NextResponse.json({ error: `Aturan ke-${bad + 1} belum lengkap (nama dan isian sesuai jenis aturan wajib diisi).` }, { status: 400 });
  await writeOrgRules(rules);
  return NextResponse.json({ rules });
}
