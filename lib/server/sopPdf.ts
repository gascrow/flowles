import { execFile } from 'node:child_process';

const MAX_PAGES = 100;
const MAX_OCR_PAGES = 20;
const OCR_TIMEOUT_MS = 15_000;
const MAX_RENDER_EDGE = 2500;
const MAX_IMAGE_PIXELS = 25_000_000;
const MAX_CONCURRENT_PDFS = 2;
let activePdfs = 0;
const LETTER = new RegExp('\\p{L}', 'u');
const NON_WORD = new RegExp('[^\\p{L}\\p{N}]+', 'gu');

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

function readOcrPage(image: Uint8Array, signal: AbortSignal): Promise<string> {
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

/** Word-overlap ratio between two normalized strings; >=0.3 means same page. */
function wordOverlap(a: string, b: string): number {
  const wordsOf = (s: string) => s.split(/\s+/).filter((w) => w.length >= 3);
  const wa = wordsOf(a);
  if (!wa.length) return 1; // empty existing = no conflict
  const setB = new Set(wordsOf(b));
  return wa.filter((w) => setB.has(w)).length / wa.length;
}

const normalize = (text: string) => text.normalize('NFKC').toLocaleLowerCase('id').replace(NON_WORD, ' ').trim();

async function extractPdf(buffer: Buffer, requestSignal?: AbortSignal) {
  const timeout = AbortSignal.timeout(90_000);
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
    if (total > MAX_PAGES) throw new SopPdfError('PDF melebihi batas 100 halaman.', 413);
    const searchablePages = pages.filter((page) => LETTER.test(page.text)).map((page) => page.num);
    const { pages: imagePages } = searchablePages.length
      ? await parser.getImage({ partial: searchablePages, imageThreshold: 300, imageBuffer: false, imageDataUrl: false })
      : { pages: [] };
    signal.throwIfAborted();
    const pagesWithImages = new Set(imagePages.filter((page) => page.images.length).map((page) => page.pageNumber));
    const searchable = new Set(searchablePages);
    const ocrPageNums = pages.filter((page) => !searchable.has(page.num) || pagesWithImages.has(page.num)).map((page) => page.num);
    if (ocrPageNums.length > MAX_OCR_PAGES) throw new SopPdfError('PDF melebihi batas 20 halaman yang memerlukan OCR.', 413);

    // Coordinate-aware text for digital pages (best-effort; falls back to pdf-parse flat text).
    const digitalPageNums = pages.filter((p) => searchable.has(p.num) && !pagesWithImages.has(p.num)).map((p) => p.num);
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
      for (const dimensions of info.pages) {
        signal.throwIfAborted();
        const page = pages[dimensions.pageNumber - 1];
        const longestEdge = Math.max(dimensions.width, dimensions.height);
        if (!Number.isFinite(longestEdge) || longestEdge <= 0) throw reviewPage(page.num);
        const screenshot = await parser.getScreenshot({
          partial: [page.num],
          scale: Math.min(4, MAX_RENDER_EDGE / longestEdge),
          imageBuffer: true,
          imageDataUrl: false,
        });
        signal.throwIfAborted();
        const image = screenshot.pages[0]?.data;
        if (!image?.length) throw reviewPage(page.num);
        const tsv = await readOcrPage(image, signal);
        // Build coordinate-aware text from TSV; fall back to flat join on parse failure.
        let recognized: string;
        try {
          const runs = tsvToPdfTextRuns(tsv);
          recognized = runs.length ? reconstructPageText(runs) : '';
        } catch {
          recognized = '';
        }
        if (!recognized.trim() || !LETTER.test(recognized)) throw reviewPage(page.num);
        // Relaxed mixed-page check: require ≥30% word overlap instead of substring.
        const existing = normalize(page.text);
        if (searchable.has(page.num) && existing.length > 10) {
          if (wordOverlap(existing, normalize(recognized)) < 0.3) throw reviewPage(page.num);
        }
        page.text = recognized;
      }
    }
    const finalText = pages
      .map((page) => (coordinateTextByPage?.get(page.num) ?? page.text).trim())
      .filter(Boolean)
      .join('\n\n');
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

export async function extractSopPdf(buffer: Buffer, signal?: AbortSignal) {
  if (activePdfs >= MAX_CONCURRENT_PDFS) {
    throw new SopPdfError('Pembacaan PDF sedang sibuk. Coba unggah ulang sebentar lagi.', 503);
  }
  activePdfs += 1;
  try {
    return await extractPdf(buffer, signal);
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
