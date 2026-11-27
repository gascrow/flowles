/**
 * Coordinate-aware helpers for PDF OCR and digital-page text extraction.
 *
 * tsvToPdfTextRuns  — converts Tesseract TSV output (level-5 word rows) into the PdfTextRun[]
 *                     format consumed by pdfLayout.reconstructPageText, preserving (x, y) so
 *                     multi-column tables survive instead of being collapsed into one line.
 *
 * extractDigitalPageRuns — extracts PdfTextRun[][] from a fully-digital PDF via pdfjs-dist so
 *                          reconstructPdfDocumentText can rebuild Markdown pipe tables from the
 *                          coordinate data.  Takes an optional pageNums array to process only
 *                          the pages that are confirmed digital (avoids re-scanning OCR pages).
 */

import type { PdfTextRun } from './pdfLayout';

export type { PdfTextRun };

/** Minimum Tesseract confidence (0-100) to include a word.  Below this the word is noisy. */
const MIN_CONF = 60;

/**
 * Parse Tesseract TSV output into PdfTextRun[].
 *
 * TSV columns (tab-separated):
 *   0:level  1:page_num  2:block_num  3:par_num  4:line_num  5:word_num
 *   6:left   7:top       8:width      9:height   10:conf     11+:text
 *
 * Only level=5 (word) rows carry useful coordinates and text.
 * Coordinates are in pixels from the top-left of the image, so y=top is already
 * in the top-down convention that pdfLayout.buildVisualLines expects (small y = higher).
 */
export function tsvToPdfTextRuns(tsv: string): PdfTextRun[] {
  const runs: PdfTextRun[] = [];
  for (const row of tsv.split(/\r?\n/)) {
    const cols = row.split('\t');
    if (cols[0] !== '5') continue;                     // word level only
    const conf = Number(cols[10]);
    if (!Number.isFinite(conf) || conf < MIN_CONF) continue;
    const text = cols.slice(11).join(' ').trim();
    if (!text) continue;
    const left = parseInt(cols[6], 10);
    const top = parseInt(cols[7], 10);
    const width = parseInt(cols[8], 10);
    const height = parseInt(cols[9], 10);
    if (!Number.isFinite(left + top + width + height)) continue;
    runs.push({
      str: text,
      x: left,
      y: top,          // top-down: 0 = top of page, matches pdfLayout sort order (ascending y)
      width,
      fontSize: Math.max(height, 10),
    });
  }
  return runs;
}

/**
 * Extract PdfTextRun[][] for the given pages from a digital PDF using pdfjs-dist.
 *
 * @param buffer     Raw PDF bytes.
 * @param pageNums   1-based page numbers to extract (default: all pages).
 * @returns          Array of runs arrays in the same order as pageNums.
 */
export async function extractDigitalPageRuns(
  buffer: Buffer,
  pageNums?: number[],
): Promise<PdfTextRun[][]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    verbosity: (pdfjs as any).VerbosityLevel?.ERRORS ?? 0,
  }).promise;

  const nums = pageNums ?? Array.from({ length: doc.numPages }, (_, i) => i + 1);
  const result: PdfTextRun[][] = [];

  try {
    for (const pageNum of nums) {
      const page = await doc.getPage(pageNum);
      try {
        const viewport = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent();
        const runs: PdfTextRun[] = [];
        for (const item of tc.items) {
          if (!('str' in item) || !(item as any).str?.trim()) continue;
          const tm = (item as any).transform as number[];
          // Convert from PDF bottom-left origin to viewport top-left origin.
          const [x, y] = viewport.convertToViewportPoint(tm[4], tm[5]);
          const fontSize = Math.max(
            Math.hypot(tm[2], tm[3]),
            Math.hypot(tm[0], tm[1]),
            (item as any).height || 0,
            10,
          );
          runs.push({
            str: (item as any).str as string,
            x,
            y,
            width: Math.max((item as any).width || 0, 0),
            fontSize,
          });
        }
        result.push(runs);
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await doc.destroy().catch(() => undefined);
  }

  return result;
}
