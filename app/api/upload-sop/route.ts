import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { requireUser } from '@/lib/auth/session';
import mammoth from 'mammoth';

const ALLOWED_EXT = new Set(['.txt', '.md', '.sop', '.pdf', '.docx']);
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

/** Text of a PDF reconstructed by (x, y) coordinates so tables and wrapped lines stay intact. */
async function extractPdfText(buffer: Buffer): Promise<{ text: string; pages: number }> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { reconstructPdfDocumentText } = await import('@/lib/server/pdfLayout');
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    verbosity: pdfjs.VerbosityLevel?.ERRORS ?? 0,
  }).promise;
  try {
    const pagesRuns: Array<Array<{ str: string; x: number; y: number; width: number; fontSize: number }>> = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      try {
        const viewport = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent();
        const runs: Array<{ str: string; x: number; y: number; width: number; fontSize: number }> = [];
        for (const item of tc.items) {
          if (!('str' in item) || !item.str) continue;
          const tm = item.transform;
          const [x, y] = viewport.convertToViewportPoint(tm[4], tm[5]);
          const fontSize = Math.max(Math.hypot(tm[2], tm[3]), Math.hypot(tm[0], tm[1]), item.height || 0, 10);
          runs.push({ str: item.str, x, y, width: Math.max(item.width || 0, 0), fontSize });
        }
        pagesRuns.push(runs);
      } finally {
        page.cleanup();
      }
    }
    return { text: reconstructPdfDocumentText(pagesRuns), pages: doc.numPages };
  } finally {
    await doc.destroy().catch(() => undefined);
  }
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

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
        { error: 'Format tidak didukung. Harap unggah berkas .pdf, .docx, .txt, .md, atau .sop.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran file maksimal 10 MB.' },
        { status: 400 }
      );
    }

    let content = '';
    let pages: number | undefined;
    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);

    if (ext === '.pdf') {
      try {
        const pdf = await extractPdfText(buffer);
        content = pdf.text;
        pages = pdf.pages || undefined;
      } catch (pdfErr: any) {
        const msg = String(pdfErr?.message || '');
        const friendly = /password/i.test(msg)
          ? 'Berkas PDF dilindungi kata sandi. Buka proteksinya terlebih dahulu.'
          : /invalid|corrupt|structure/i.test(msg)
            ? 'Berkas PDF rusak atau bukan PDF yang valid.'
            : `Gagal membaca isi berkas PDF: ${msg || 'format tidak didukung'}`;
        return NextResponse.json({ error: friendly }, { status: 400 });
      }
      if (!content.trim()) {
        return NextResponse.json(
          {
            error:
              'PDF tidak berisi teks yang bisa dibaca (kemungkinan hasil scan/gambar). Gunakan PDF yang teksnya bisa diseleksi, atau salin teks SOP ke panel chat.',
          },
          { status: 400 }
        );
      }
    } else if (ext === '.docx') {
      try {
        const res = await mammoth.extractRawText({ buffer });
        content = res.value || '';
      } catch (docxErr: any) {
        return NextResponse.json(
          { error: `Gagal membaca isi berkas DOCX: ${docxErr.message || 'Format tidak didukung'}` },
          { status: 400 }
        );
      }
    } else {
      content = buffer.toString('utf-8');
    }

    content = content.trim();
    if (!content) {
      return NextResponse.json({ error: 'Dokumen tidak memuat teks narasi yang terbaca.' }, { status: 400 });
    }

    return NextResponse.json({
      id: randomUUID(),
      filename: file.name,
      size: file.size,
      ...(pages ? { pages } : {}),
      content,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal mengunggah file';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
