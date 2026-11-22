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
    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);

    if (ext === '.pdf') {
      try {
        const { PDFParse } = await import('pdf-parse');
        if (typeof PDFParse === 'function') {
          const parser = new (PDFParse as any)({ data: buffer });
          const res = await parser.getText();
          content = res.text || '';
        } else {
          const pdfModule = await import('pdf-parse');
          const pdfFunc = (pdfModule as any).default || pdfModule;
          const res = await pdfFunc(buffer);
          content = res.text || '';
        }
      } catch (pdfErr: any) {
        return NextResponse.json(
          { error: `Gagal membaca isi berkas PDF: ${pdfErr.message || 'Format tidak didukung'}` },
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
      content,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal mengunggah file';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
