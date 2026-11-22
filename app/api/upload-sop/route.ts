import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { requireUser } from '@/lib/auth/session';

const ALLOWED_EXT = new Set(['.txt', '.md', '.sop']);
const MAX_BYTES = 1 * 1024 * 1024; // 1 MB

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const form = await req.formData();
    const file = form.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File wajib diunggah.' }, { status: 400 });
    }

    const ext = extensionOf(file.name);
    if (!ALLOWED_EXT.has(ext)) {
      return NextResponse.json(
        { error: 'Hanya .txt, .md, atau .sop yang diizinkan.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran file maksimal 1 MB.' },
        { status: 400 }
      );
    }

    const content = (await file.text()).trim();
    if (!content) {
      return NextResponse.json({ error: 'File kosong.' }, { status: 400 });
    }

    // ponytail: in-memory id only; persist when chat history/reuse needs it
    return NextResponse.json({
      id: randomUUID(),
      filename: file.name,
      content,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal mengunggah file';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
