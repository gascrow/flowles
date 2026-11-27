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

function interpretTsv(tsv: string, page: number) {
  const lines = new Map<string, string[]>();
  let words = 0;
  let confidence = 0;
  let lowConfidence = 0;
  for (const row of tsv.split(/\r?\n/)) {
    const columns = row.split('\t');
    if (columns[0] !== '5') continue;
    const word = columns.slice(11).join(' ').trim();
    const score = Number(columns[10]);
    if (!word || !Number.isFinite(score) || score < 0) continue;

    const key = columns.slice(2, 5).join(':');
    const line = lines.get(key) || [];
    line.push(word);
    lines.set(key, line);
    words += 1;
    confidence += score;
    if (score < 45) lowConfidence += 1;
  }

  const text = Array.from(lines.values(), (line) => line.join(' ')).join('\n');
  // shortcut: initial confidence thresholds are conservative, calibrate against representative Indonesian scans.
  if (!LETTER.test(text) || confidence / words < 75 || lowConfidence / words > 0.15) throw reviewPage(page);
  return text;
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
    // shortcut: large embedded images flag mixed pages for OCR, use position-aware analysis if small insets need detection.
    const { pages: imagePages } = searchablePages.length
      ? await parser.getImage({ partial: searchablePages, imageThreshold: 300, imageBuffer: false, imageDataUrl: false })
      : { pages: [] };
    signal.throwIfAborted();
    const pagesWithImages = new Set(imagePages.filter((page) => page.images.length).map((page) => page.pageNumber));
    const searchable = new Set(searchablePages);
    const ocrPages = pages.filter((page) => !searchable.has(page.num) || pagesWithImages.has(page.num)).map((page) => page.num);
    if (ocrPages.length > MAX_OCR_PAGES) throw new SopPdfError('PDF melebihi batas 20 halaman yang memerlukan OCR.', 413);
    if (ocrPages.length > 0) {
      const info = await parser.getInfo({ partial: ocrPages, parsePageInfo: true });
      if (info.pages.length !== ocrPages.length) throw reviewPage(ocrPages[0]);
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
        const recognized = interpretTsv(await readOcrPage(image, signal), page.num);
        const existing = normalize(page.text);
        const recognizedText = ' ' + normalize(recognized) + ' ';
        if (searchable.has(page.num) && !recognizedText.includes(' ' + existing + ' ')) throw reviewPage(page.num);
        page.text = recognized;
      }
    }
    return { text: pages.map((page) => page.text.trim()).filter(Boolean).join('\n\n'), pages: total, ocrPages };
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
