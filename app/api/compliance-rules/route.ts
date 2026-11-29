import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { readUserRules, RuleError, writeUserRules } from '@/lib/server/complianceRules';

export const dynamic = 'force-dynamic';

/** The signed-in user's compliance rules: their SOPs are checked against them. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ rules: await readUserRules(auth.token) });
}

/** Replace the user's rule list. Incomplete rules, or rules without a source document, are rejected. */
export async function PUT(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  const body = await req.json().catch(() => ({}));
  if (!Array.isArray(body.rules)) return NextResponse.json({ error: 'Daftar aturan tidak valid.' }, { status: 400 });
  try {
    return NextResponse.json({ rules: await writeUserRules(auth.token, body.rules) });
  } catch (err) {
    if (err instanceof RuleError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Aturan gagal disimpan.' }, { status: 500 });
  }
}
