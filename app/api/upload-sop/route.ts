import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { SopPrivacyError } from '@/lib/server/sopPrivacy';
import { processSopUpload } from '@/lib/server/sopUpload';
import { startSopJob } from '@/lib/server/sopJobs';

const ALLOWED_EXT = new Set(['.txt', '.md', '.sop', '.pdf', '.docx', '.png', '.jpg', '.jpeg', '.webp']);
const MAX_BYTES = 50 * 1024 * 1024; // 50 MB: room for SOP books of several hundred pages
const MAX_REQUEST_BYTES = MAX_BYTES + 64 * 1024;

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const tooLarge = () => new SopPrivacyError(413, 'Ukuran file maksimal 50 MB.');
    if (Number(req.headers.get('content-length')) > MAX_REQUEST_BYTES) throw tooLarge();
    let bytes = 0;
    const body = req.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > MAX_REQUEST_BYTES) throw tooLarge();
        controller.enqueue(chunk);
      },
    }));
    const form = await new Response(body, { headers: req.headers }).formData().catch((error: unknown) => {
      if (error instanceof SopPrivacyError) throw error;
      throw new SopPrivacyError(400, 'Unggahan dokumen tidak valid.');
    });
    const file = form.get('file');
    const knowledgeId = form.get('knowledgeId');
    if (knowledgeId !== null && (typeof knowledgeId !== 'string' || !/^[\w-]{8,100}$/.test(knowledgeId))) {
      return NextResponse.json({ error: 'Knowledge ID tidak valid.' }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File wajib diunggah.' }, { status: 400 });
    }

    const ext = extensionOf(file.name);
    if (!ALLOWED_EXT.has(ext)) {
      return NextResponse.json(
        { error: 'Format tidak didukung. Harap unggah berkas .pdf, .docx, .txt, .md, .sop, .png, .jpg, atau .webp.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran file maksimal 50 MB.' },
        { status: 400 }
      );
    }

    const fileBytes = Buffer.from(await file.arrayBuffer());
    // mode=job: answer at once with a job id and process in the background (large scanned books), so the
    // work is not bound by this request's time limit. The client polls /api/upload-sop/jobs/[id].
    if (form.get('mode') === 'job') {
      const job = startSopJob({ userId: auth.user.id, token: auth.token, bytes: fileBytes, ext, size: file.size, knowledgeId });
      return NextResponse.json({ jobId: job.id }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
    }
    const result = await processSopUpload({ bytes: fileBytes, ext, size: file.size, knowledgeId, token: auth.token, signal: req.signal });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    if (err instanceof SopPrivacyError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Gagal mengunggah berkas SOP.' }, { status: 500 });
  }
}
