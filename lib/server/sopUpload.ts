import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import mammoth from 'mammoth';
import { protectSopText, SopPrivacyError } from './sopPrivacy';
import { indexProtectedSop } from './sopKnowledge';
import { extractSopImage, extractSopPdf, SopPdfError, type SopPdfProgress } from './sopPdf';

export const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);

/** What an upload returns to the client; the text is already masked. */
export type SopUploadResult = {
  id: string;
  filename: string;
  size: number;
  pages?: number;
  ocrPages?: number[];
  indexed?: boolean;
  /** True when the text came from the cache of an earlier upload of the same file. */
  cached?: boolean;
  content: string;
};

export type SopUploadProgress = SopPdfProgress | { stage: 'privacy' | 'indexing'; done: number; total: number };

type Extracted = { content: string; pages?: number; ocrPages?: number[] };

// ---------- Cache of masked text, keyed by file content ----------
// Only the masked text is stored, never the raw extraction, so the cache holds no personal data the model
// would not see anyway. Re-uploading the same file (for example on "Buat ulang") skips OCR and NER.
const CACHE_DIR = resolve(process.env.FLOWLESS_SOP_CACHE_DIR || '.data/sop-cache');
const CACHE_TTL_MS = 7 * 24 * 60 * 60_000;
const CACHE_MAX_FILES = 200;

// Bump when extraction or masking changes, so earlier results are not served with the old behaviour.
const CACHE_VERSION = 'v3';
const cacheKey = (bytes: Buffer, ext: string) => createHash('sha256').update(CACHE_VERSION).update(ext).update(bytes).digest('hex');

async function readCache(key: string): Promise<Extracted | null> {
  try {
    const path = join(CACHE_DIR, key + '.json');
    if (Date.now() - (await stat(path)).mtimeMs > CACHE_TTL_MS) return null;
    const data = JSON.parse(await readFile(path, 'utf8'));
    return typeof data?.content === 'string' && data.content ? data : null;
  } catch {
    return null;
  }
}

async function writeCache(key: string, value: Extracted) {
  try {
    await mkdir(CACHE_DIR, { recursive: true, mode: 0o700 });
    await writeFile(join(CACHE_DIR, key + '.json'), JSON.stringify(value), { mode: 0o600 });
    const files = await readdir(CACHE_DIR);
    if (files.length > CACHE_MAX_FILES) {
      // Drop the oldest entries; the cache is only a speed-up.
      const dated = await Promise.all(files.map(async (f) => ({ f, t: (await stat(join(CACHE_DIR, f))).mtimeMs })));
      dated.sort((a, b) => a.t - b.t);
      await Promise.all(dated.slice(0, files.length - CACHE_MAX_FILES).map(({ f }) => rm(join(CACHE_DIR, f), { force: true })));
    }
  } catch {
    // A cache that cannot be written only costs speed.
  }
}

/**
 * Extracts, masks and optionally indexes one uploaded SOP file. Shared by the direct upload request and the
 * background upload job. Throws SopPrivacyError or SopPdfError with a user-facing message.
 */
export async function processSopUpload(input: {
  bytes: Buffer;
  ext: string;
  size: number;
  knowledgeId?: string | null;
  token: string;
  signal?: AbortSignal;
  background?: boolean;
  onProgress?: (progress: SopUploadProgress) => void;
}): Promise<SopUploadResult> {
  const { bytes, ext, size, knowledgeId, token, signal, background, onProgress } = input;
  const key = cacheKey(bytes, ext);
  let extracted = await readCache(key);
  const cached = Boolean(extracted);

  if (!extracted) {
    let content = '';
    let pages: number | undefined;
    let ocrPages: number[] | undefined;
    if (ext === '.pdf') {
      try {
        const pdf = await extractSopPdf(bytes, signal, { background, onProgress });
        content = pdf.text;
        pages = pdf.pages || undefined;
        ocrPages = pdf.ocrPages;
      } catch (pdfErr: unknown) {
        if (pdfErr instanceof SopPdfError) throw new SopPrivacyError(pdfErr.status, pdfErr.message);
        const msg = pdfErr instanceof Error ? pdfErr.message : '';
        const friendly = /password/i.test(msg)
          ? 'Berkas PDF dilindungi kata sandi. Buka proteksinya terlebih dahulu.'
          : /invalid|corrupt|structure/i.test(msg)
            ? 'Berkas PDF rusak atau bukan PDF yang valid.'
            : 'Gagal membaca isi berkas PDF.';
        throw new SopPrivacyError(400, friendly);
      }
    } else if (IMAGE_EXT.has(ext)) {
      try {
        content = await extractSopImage(bytes, signal);
      } catch (imgErr: unknown) {
        if (imgErr instanceof SopPdfError) throw new SopPrivacyError(imgErr.status, imgErr.message);
        throw new SopPrivacyError(400, 'Gagal membaca teks dari gambar. Pastikan kualitas gambar cukup jelas.');
      }
    } else if (ext === '.docx') {
      try {
        content = (await mammoth.extractRawText({ buffer: bytes })).value || '';
      } catch {
        throw new SopPrivacyError(400, 'Gagal membaca isi berkas DOCX.');
      }
    } else {
      content = bytes.toString('utf-8');
    }

    content = content.trim();
    if (!content) throw new SopPrivacyError(400, 'Dokumen tidak memuat teks narasi yang terbaca.');
    onProgress?.({ stage: 'privacy', done: 0, total: 1 });
    const protectedText = await protectSopText(content, signal);
    extracted = { content: protectedText, pages, ocrPages };
    await writeCache(key, extracted);
  }

  const id = randomUUID();
  const filename = 'SOP-' + id.slice(0, 8);
  if (knowledgeId) {
    onProgress?.({ stage: 'indexing', done: 0, total: 1 });
    await indexProtectedSop(knowledgeId, extracted.content, filename + '.txt', token);
  }
  return {
    id,
    filename: filename + ext,
    size,
    ...(extracted.pages ? { pages: extracted.pages } : {}),
    ...(extracted.ocrPages?.length ? { ocrPages: extracted.ocrPages } : {}),
    ...(knowledgeId ? { indexed: true } : {}),
    ...(cached ? { cached: true } : {}),
    content: extracted.content,
  };
}
