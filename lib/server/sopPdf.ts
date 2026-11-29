import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { existsSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

// SOP books from a whole agency run to several hundred pages; splitting into single SOPs happens later.
const MAX_PAGES = 1000;
const EXTRACT_TIMEOUT_MS = 240_000;
const OCR_TIMEOUT_MS = 15_000;
const RENDER_TIMEOUT_MS = 20_000;
const MAX_OCR_WORKERS = 6;
const MAX_RENDER_EDGE = 2500;
const MAX_IMAGE_PIXELS = 25_000_000;
const MAX_CONCURRENT_PDFS = 2;
let activePdfs = 0;
const LETTER = new RegExp('\\p{L}', 'u');
const NON_WORD = new RegExp('[^\\p{L}\\p{N}]+', 'gu');
const WORDISH = new RegExp('\\p{L}{3,}', 'u');
const HAS_ALNUM = new RegExp('[\\p{L}\\p{N}]', 'u');
/** Below this many tokens a page is too short to judge (a title, a page number). */
const MIN_TOKENS_TO_JUDGE = 20;
/** Share of tokens that must contain a real word (3+ letters in a row) for a text layer to count as readable. */
const MIN_WORD_SHARE = 0.4;
/** A readable page with fewer words than this and an image is OCR'd as well, in case the image holds text. */
const SHORT_PAGE_WORDS = 80;
const wordCount = (text: string) => text.split(/\s+/).filter((t) => WORDISH.test(t)).length;

/**
 * Whether extracted text reads as language rather than OCR debris. Scans that were OCR'd at the wrong
 * orientation (common with rotated landscape SOP tables) carry an embedded text layer of single
 * characters and symbols, which passes a simple "has letters" check but is useless to the model.
 */
export function isReadableText(text: string): boolean {
  // Punctuation-only tokens (table pipes and rules from the layout rebuild) say nothing either way.
  const tokens = text.split(/\s+/).filter((t) => HAS_ALNUM.test(t));
  if (tokens.length < MIN_TOKENS_TO_JUDGE) return true;
  const words = tokens.filter((t) => WORDISH.test(t)).length;
  return words / tokens.length >= MIN_WORD_SHARE;
}

export class SopPdfError extends Error {
  constructor(message: string, readonly status: 413 | 422 | 503) {
    super(message);
  }
}

function reviewPage(page: number) {
  return new SopPdfError(
    'Teks halaman ' + page + ' belum cukup jelas untuk diproses. Periksa hasil pindai dan unggah ulang.',
    422
  );
}

function readTesseractPage(image: Uint8Array, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile('tesseract', ['stdin', 'stdout', '-l', 'ind+eng', 'tsv'], {
      windowsHide: true,
      signal,
      timeout: OCR_TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
      env: {
        NODE_ENV: process.env.NODE_ENV,
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        TESSDATA_PREFIX: process.env.TESSDATA_PREFIX,
        OMP_THREAD_LIMIT: '1',
      },
    }, (error, stdout) => {
      if (error) reject(new SopPdfError('OCR lokal tidak tersedia atau melewati batas waktu.', 503));
      else resolve(stdout);
    });
    child.stdin?.on('error', () => {
      // An early process exit also closes its stdin. The exit callback reports the failure.
    });
    child.stdin?.end(image);
  });
}

/** Caps how many processes of one kind run at once across all requests. */
function createSlots(size: number) {
  let active = 0;
  const waiting: Array<() => void> = [];
  return {
    size,
    async run<T>(task: () => Promise<T>): Promise<T> {
      // A finished task hands its slot straight to the next waiter, so the count never overshoots.
      if (active >= size) await new Promise<void>((resolve) => waiting.push(resolve));
      else active += 1;
      try {
        return await task();
      } finally {
        const next = waiting.shift();
        if (next) next();
        else active -= 1;
      }
    },
  };
}

/** Tesseract processes run one core each; keep one core free for the web server. */
const ocrSlots = createSlots(Math.max(1, Math.min(MAX_OCR_WORKERS, availableParallelism() - 1)));
/**
 * Scanned pages one direct upload may carry (background jobs have no such limit). One Tesseract process
 * reads a page in about 2 s, so each process gets 50 pages to stay well inside the upload time limit
 * (1 process allows 50 pages, 6 allow 300). RapidOCR takes about 4 times as long, so it gets 12.
 */
const maxDirectOcrPages = (engine: OcrEngine) => Math.min(300, ocrSlots.size * (engine === 'rapidocr' ? 12 : 50));

/**
 * Whether Tesseract found no word at all on a page, at any confidence: a blank sheet. Scanned books often
 * carry empty separator or back pages, which would otherwise fail the readability check.
 */
function isBlankTsv(tsv: string): boolean {
  return !tsv.split(/\r?\n/).some((row) => {
    const cols = row.split('\t');
    return cols[0] === '5' && cols.slice(11).join(' ').trim() !== '';
  });
}

/**
 * Renders one page with poppler's pdftoppm, which applies the page rotation. Used when pdfjs cannot draw a
 * page (some fonts in scanner-made PDFs make its canvas text drawing throw), since OCR only needs pixels.
 */
function renderWithPoppler(pdf: Buffer, pageNum: number, signal: AbortSignal): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'pdftoppm',
      ['-f', String(pageNum), '-l', String(pageNum), '-scale-to', String(MAX_RENDER_EDGE), '-png', '-singlefile', '-'],
      {
        windowsHide: true,
        signal,
        timeout: RENDER_TIMEOUT_MS,
        maxBuffer: 64 * 1024 * 1024,
        encoding: 'buffer' as const,
        env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
      },
      (error: Error | null, stdout: Buffer) => {
        if (error || !stdout?.length) reject(reviewPage(pageNum));
        else resolve(new Uint8Array(stdout));
      },
    );
    child.stdin?.on('error', () => {
      // An early exit also closes stdin; the exit callback reports the failure.
    });
    child.stdin?.end(pdf);
  });
}

// ---------- OCR engines ----------
// RapidOCR (PP-OCR models on ONNX Runtime, in the local SOP Python environment) reads scanned tables and
// small print far more accurately than Tesseract, at roughly 4 times the time per page. It is used when
// installed; Tesseract stays as the fallback for any page RapidOCR cannot read, and as the only engine
// where RapidOCR is absent. FLOWLESS_OCR_ENGINE=tesseract|rapidocr forces one.
export type OcrEngine = 'rapidocr' | 'tesseract';
const RAPID_TIMEOUT_MS = 60_000;

function sopPython(): string {
  const local = resolvePath('.data/sop-venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  return process.env.FLOWLESS_SOP_PYTHON || (existsSync(local) ? local : process.platform === 'win32' ? 'python' : 'python3');
}

let engineProbe: Promise<OcrEngine> | null = null;
/** The OCR engine for this server, decided once. */
export function ocrEngine(): Promise<OcrEngine> {
  const forced = process.env.FLOWLESS_OCR_ENGINE;
  if (forced === 'tesseract' || forced === 'rapidocr') return Promise.resolve(forced);
  engineProbe ??= new Promise((done) => {
    execFile(sopPython(), ['-I', '-c', 'import rapidocr_onnxruntime'], { windowsHide: true, timeout: 20_000, env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } },
      (error) => done(error ? 'tesseract' : 'rapidocr'));
  });
  return engineProbe;
}

function readRapidOcrPage(image: Uint8Array, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(sopPython(), ['-I', resolvePath('backend/sop_ocr.py')], {
      windowsHide: true,
      signal,
      timeout: RAPID_TIMEOUT_MS,
      maxBuffer: 4 * 1024 * 1024,
      env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, OMP_NUM_THREADS: '1' },
    }, (error, stdout) => {
      if (error || !stdout) reject(new SopPdfError('OCR lokal tidak tersedia atau melewati batas waktu.', 503));
      else resolve(stdout);
    });
    child.stdin?.on('error', () => {
      // An early exit also closes stdin; the exit callback reports the failure.
    });
    child.stdin?.end(image);
  });
}

/** One page image to Tesseract-style TSV with the server's engine, falling back to Tesseract. */
async function readOcrPage(image: Uint8Array, signal: AbortSignal): Promise<string> {
  if ((await ocrEngine()) === 'rapidocr') {
    try {
      return await readRapidOcrPage(image, signal);
    } catch {
      signal.throwIfAborted();
    }
  }
  return readTesseractPage(image, signal);
}

/** Word-overlap ratio between two normalized strings; >=0.3 means same page. */
function wordOverlap(a: string, b: string): number {
  const wordsOf = (s: string) => s.split(/\s+/).filter((w) => w.length >= 3);
  const wa = wordsOf(a);
  if (!wa.length) return 1; // empty existing = no conflict
  const setB = new Set(wordsOf(b));
  return wa.filter((w) => setB.has(w)).length / wa.length;
}

const normalize = (text: string) => text.normalize('NFKC').toLocaleLowerCase('id').replace(NON_WORD, ' ').trim();

/** Progress of a PDF read, for upload jobs that report it to the user. */
export type SopPdfProgress = { stage: 'reading' | 'ocr'; done: number; total: number };

export type SopPdfOptions = {
  onProgress?: (progress: SopPdfProgress) => void;
  /**
   * Background jobs are not bound by the upload request's time limit, so they may OCR every page and take
   * longer. Requests keep the limits sized to finish within it.
   */
  background?: boolean;
};

/** Time a background job may spend on one PDF (OCR of up to MAX_PAGES scanned pages). */
const BACKGROUND_TIMEOUT_MS = 60 * 60_000;

async function extractPdf(buffer: Buffer, requestSignal?: AbortSignal, options: SopPdfOptions = {}) {
  const { onProgress, background = false } = options;
  const maxOcrPages = background ? MAX_PAGES : maxDirectOcrPages(await ocrEngine());
  const timeout = AbortSignal.timeout(background ? BACKGROUND_TIMEOUT_MS : EXTRACT_TIMEOUT_MS);
  const signal = requestSignal ? AbortSignal.any([requestSignal, timeout]) : timeout;
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({
    data: buffer,
    verbosity: 0,
    isEvalSupported: false,
    maxImageSize: MAX_IMAGE_PIXELS,
    stopAtErrors: true,
  });

  async function extract() {
    signal.throwIfAborted();
    const { total, pages } = await parser.getText({ first: MAX_PAGES, pageJoiner: '' });
    signal.throwIfAborted();
    if (total > MAX_PAGES) throw new SopPdfError(`PDF melebihi batas ${MAX_PAGES} halaman.`, 413);
    onProgress?.({ stage: 'reading', done: total, total });
    // A page counts as searchable only if its text layer reads as language; a broken layer (a scan OCR'd at
    // the wrong orientation) is ignored and the page is recognized again locally.
    const searchablePages = pages.filter((page) => LETTER.test(page.text) && isReadableText(page.text)).map((page) => page.num);
    const { pages: imagePages } = searchablePages.length
      ? await parser.getImage({ partial: searchablePages, imageThreshold: 300, imageBuffer: false, imageDataUrl: false })
      : { pages: [] };
    signal.throwIfAborted();
    const pagesWithImages = new Set(imagePages.filter((page) => page.images.length).map((page) => page.pageNumber));
    const searchable = new Set(searchablePages);
    // Pages without a readable text layer must be recognized. A readable page that also carries an image is
    // recognized too when its own text is short (the image likely holds the content), while the OCR budget
    // lasts. A page full of text with a letterhead logo, as in most SOP books, reads fine from its layer.
    const mustOcr = pages.filter((page) => !searchable.has(page.num)).map((page) => page.num);
    if (mustOcr.length > maxOcrPages) {
      throw new SopPdfError(
        `PDF memuat ${mustOcr.length} halaman hasil pindai, melebihi batas ${maxOcrPages} halaman OCR. Bagi dokumen menjadi beberapa bagian.`,
        413,
      );
    }
    const optionalOcr = pages
      .filter((page) => searchable.has(page.num) && pagesWithImages.has(page.num) && wordCount(page.text) < SHORT_PAGE_WORDS)
      .map((page) => page.num)
      .slice(0, maxOcrPages - mustOcr.length);
    const ocrSet = new Set([...mustOcr, ...optionalOcr]);
    const ocrPageNums = pages.filter((page) => ocrSet.has(page.num)).map((page) => page.num);

    // Coordinate-aware text for digital pages (best-effort; falls back to pdf-parse flat text).
    const digitalPageNums = pages.filter((p) => searchable.has(p.num) && !ocrSet.has(p.num)).map((p) => p.num);
    let coordinateTextByPage: Map<number, string> | null = null;
    if (digitalPageNums.length) {
      try {
        const { extractDigitalPageRuns } = await import('./pdfOcrLayout');
        const { reconstructPageText } = await import('./pdfLayout');
        const pagesRuns = await extractDigitalPageRuns(buffer, digitalPageNums);
        coordinateTextByPage = new Map(
          digitalPageNums.map((num, i) => [num, reconstructPageText(pagesRuns[i])]),
        );
      } catch {
        // graceful degradation: pdf-parse flat text used below
      }
    }

    if (ocrPageNums.length > 0) {
      const info = await parser.getInfo({ partial: ocrPageNums, parsePageInfo: true });
      if (info.pages.length !== ocrPageNums.length) throw reviewPage(ocrPageNums[0]);
      const { tsvToPdfTextRuns } = await import('./pdfOcrLayout');
      const { reconstructPageText } = await import('./pdfLayout');
      // Pages are recognized by a pool of Tesseract processes (one core each). pdfjs renders in order
      // because it shares one document; the poppler fallback renders inside the pool, in parallel. At most
      // twice the pool size of pages wait at a time, which bounds memory.
      const recognize = async (num: number, image: Uint8Array | undefined) => {
        const page = pages[num - 1];
        // Without a pdfjs image, poppler renders the page inside the same slot (it is a process too).
        // A blank page (a separator sheet in a scanned book) is skipped rather than failing the upload.
        const tsv = await ocrSlots.run(async () =>
          readOcrPage(image ?? (await renderWithPoppler(buffer, num, signal)), signal),
        );
        ocrDone += 1;
        onProgress?.({ stage: 'ocr', done: ocrDone, total: ocrPageNums.length });
        if (isBlankTsv(tsv)) {
          blankPages.push(num);
          page.text = '';
          return;
        }
        // Build coordinate-aware text from TSV; fall back to flat join on parse failure.
        let recognized: string;
        try {
          const runs = tsvToPdfTextRuns(tsv);
          recognized = runs.length ? reconstructPageText(runs) : '';
        } catch {
          recognized = '';
        }
        if (!recognized.trim() || !LETTER.test(recognized) || !isReadableText(recognized)) throw reviewPage(num);
        // Relaxed mixed-page check: require ≥30% word overlap instead of substring.
        const existing = normalize(page.text);
        if (searchable.has(num) && existing.length > 10) {
          if (wordOverlap(existing, normalize(recognized)) < 0.3) throw reviewPage(num);
        }
        page.text = recognized;
      };

      let ocrDone = 0;
      const blankPages: number[] = [];
      onProgress?.({ stage: 'ocr', done: 0, total: ocrPageNums.length });
      const inFlight = new Set<Promise<void>>();
      let failure: unknown;
      // Once pdfjs fails to draw a page of this file it will fail on the rest too; go straight to poppler.
      let usePoppler = false;
      for (const dimensions of info.pages) {
        signal.throwIfAborted();
        if (failure) break;
        const num = dimensions.pageNumber;
        const longestEdge = Math.max(dimensions.width, dimensions.height);
        if (!Number.isFinite(longestEdge) || longestEdge <= 0) throw reviewPage(num);
        let image: Uint8Array | undefined;
        if (!usePoppler) {
          try {
            const screenshot = await parser.getScreenshot({
              partial: [num],
              scale: Math.min(4, MAX_RENDER_EDGE / longestEdge),
              imageBuffer: true,
              imageDataUrl: false,
            });
            image = screenshot.pages[0]?.data;
          } catch {
            usePoppler = true;
          }
        }
        signal.throwIfAborted();
        const job: Promise<void> = recognize(num, image?.length ? image : undefined).catch((error) => {
          failure ??= error;
        }).finally(() => inFlight.delete(job));
        inFlight.add(job);
        while (inFlight.size >= ocrSlots.size * 2) await Promise.race(inFlight);
      }
      await Promise.all(inFlight);
      if (failure) throw failure;
      // Blank sheets are skipped only next to scanned pages that did read; a scan with nothing readable at
      // all is a failed scan, not an empty document.
      if (blankPages.length && blankPages.length === ocrPageNums.length) throw reviewPage(Math.min(...blankPages));
    }
    const finalText = pages
      .map((page) => (coordinateTextByPage?.get(page.num) ?? page.text).trim())
      .filter(Boolean)
      .join('\n\n');
    // Last guard: never hand OCR debris to the model as if it were the SOP.
    if (!isReadableText(finalText)) {
      throw new SopPdfError('Teks PDF tidak terbaca dengan benar. Periksa hasil pindai atau unggah versi aslinya.', 422);
    }
    return { text: finalText, pages: total, ocrPages: ocrPageNums };
  }

  let onAbort: (() => void) | undefined;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(new SopPdfError('Pembacaan PDF lokal dibatalkan atau melewati batas waktu.', 503));
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    return await Promise.race([aborted, extract()]);
  } catch (error) {
    if (signal.aborted) throw new SopPdfError('Pembacaan PDF lokal dibatalkan atau melewati batas waktu.', 503);
    throw error;
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
    await parser.destroy().catch(() => undefined);
  }
}

export async function extractSopPdf(buffer: Buffer, signal?: AbortSignal, options?: SopPdfOptions) {
  if (activePdfs >= MAX_CONCURRENT_PDFS) {
    throw new SopPdfError('Pembacaan PDF sedang sibuk. Coba unggah ulang sebentar lagi.', 503);
  }
  activePdfs += 1;
  try {
    return await extractPdf(buffer, signal, options);
  } finally {
    activePdfs -= 1;
  }
}

/** Extract plain text from a raster image file (PNG/JPG/WEBP) via Tesseract OCR. */
export async function extractSopImage(buffer: Buffer, signal?: AbortSignal): Promise<string> {
  const timeout = AbortSignal.timeout(OCR_TIMEOUT_MS * 2);
  const sig = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const tsv = await readOcrPage(new Uint8Array(buffer), sig);
  const { tsvToPdfTextRuns } = await import('./pdfOcrLayout');
  const { reconstructPageText } = await import('./pdfLayout');
  try {
    const runs = tsvToPdfTextRuns(tsv);
    if (runs.length) return reconstructPageText(runs);
  } catch {
    // fall through to flat join
  }
  // flat join fallback
  return tsv.split(/\r?\n/).filter((r) => r.split('\t')[0] === '5').map((r) => r.split('\t').slice(11).join(' ').trim()).filter(Boolean).join('\n');
}
