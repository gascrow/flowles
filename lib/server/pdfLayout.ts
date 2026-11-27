/**
 * Coordinate-aware PDF text & table layout reconstruction.
 *
 * `pdf-parse` emits text in raw PDF stream order and inserts hard newlines on every visual line
 * wrap, which scrambles table cells and splits headings/sentences mid-phrase. Grouping text runs by
 * visual (y, x) coordinates lets us reconstruct multi-column tables as Markdown tables and unwrap
 * soft line breaks inside paragraphs and headings.
 */

export interface PdfTextRun {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

interface TextSegment {
  x: number;
  endX: number;
  text: string;
  fontSize: number;
}

interface VisualLine {
  y: number;
  fontSize: number;
  minX: number;
  maxX: number;
  segments: TextSegment[];
}

interface ColumnBand {
  start: number;
  end: number;
}

const LIST_OR_HEADING_START =
  /^(?:\d+(?:\.\d+)*[.)](?:\s|$)|[a-zA-Z][.)]\s|[-*•▪◦‣]\s|BAB\s+[IVX0-9]+|Pasal\s+\d+|Bagian\s+|Lampiran\s+|(?:Tujuan|Ruang Lingkup|Definisi|Referensi|Dasar Hukum|Pelaksana|Pihak Terkait|Dokumen|Kualifikasi|Peralatan|Peringatan|Pencatatan|Standar|Prosedur)\s*:)/i;

const ROW_NUMBER_START = /^(?:\d+(?:\.\d+)*[.)]?|[a-zA-Z][.)])(?:\s|$)/;

const PAGE_FOOTER_LINE = /^(?:--\s*\d+\s+of\s+\d+\s*--|(?:Halaman|Hal\.?|Page)\s*\d+(?:\s*(?:dari|of|\/)\s*\d+)?)$/i;

function normalizeRuns(runs: PdfTextRun[]): Array<PdfTextRun & { trimmed: string; leadSpace: boolean; trailSpace: boolean }> {
  const out: Array<PdfTextRun & { trimmed: string; leadSpace: boolean; trailSpace: boolean }> = [];
  for (const r of runs) {
    if (!r.str || !r.str.trim()) continue;
    const trimmed = r.str.replace(/\s+/g, ' ').trim();
    if (!trimmed) continue;
    out.push({
      ...r,
      trimmed,
      leadSpace: /^\s/.test(r.str),
      trailSpace: /\s$/.test(r.str),
    });
  }
  return out;
}

/** Group positioned runs into top-to-bottom visual lines and split each line into horizontal segments. */
function buildVisualLines(runs: PdfTextRun[]): VisualLine[] {
  const clean = normalizeRuns(runs);
  if (clean.length === 0) return [];

  clean.sort((a, b) => a.y - b.y || a.x - b.x);

  const rawLines: Array<{ y: number; fontSize: number; items: typeof clean }> = [];
  for (const item of clean) {
    const prev = rawLines[rawLines.length - 1];
    const lineTol = prev ? Math.max(3.2, Math.min(prev.fontSize, item.fontSize) * 0.45) : 0;
    if (prev && Math.abs(item.y - prev.y) <= lineTol) {
      const n = prev.items.length;
      prev.y = (prev.y * n + item.y) / (n + 1);
      prev.fontSize = Math.max(prev.fontSize, item.fontSize);
      prev.items.push(item);
    } else {
      rawLines.push({ y: item.y, fontSize: item.fontSize, items: [item] });
    }
  }

  const visualLines: VisualLine[] = [];
  for (const line of rawLines) {
    line.items.sort((a, b) => a.x - b.x);
    const segments: TextSegment[] = [];

    for (const item of line.items) {
      const prevSeg = segments[segments.length - 1];
      const itemEnd = item.x + item.width;
      if (!prevSeg) {
        segments.push({ x: item.x, endX: itemEnd, text: item.trimmed, fontSize: item.fontSize });
        continue;
      }

      const gap = item.x - prevSeg.endX;
      const fs = Math.max(prevSeg.fontSize, item.fontSize, 10);
      const colGapThreshold = Math.max(7.5, fs * 0.72);

      if (gap > colGapThreshold) {
        segments.push({ x: item.x, endX: itemEnd, text: item.trimmed, fontSize: item.fontSize });
      } else {
        const prevItem = line.items[line.items.indexOf(item) - 1];
        const needSpace =
          gap > fs * 0.14 ||
          Boolean(prevItem?.trailSpace) ||
          item.leadSpace;
        prevSeg.text = needSpace ? `${prevSeg.text} ${item.trimmed}` : `${prevSeg.text}${item.trimmed}`;
        prevSeg.endX = Math.max(prevSeg.endX, itemEnd);
        prevSeg.fontSize = Math.max(prevSeg.fontSize, item.fontSize);
      }
    }

    const joinedText = segments.map((s) => s.text).join(' ').trim();
    if (!joinedText || PAGE_FOOTER_LINE.test(joinedText)) continue;

    visualLines.push({
      y: line.y,
      fontSize: line.fontSize,
      minX: segments[0].x,
      maxX: segments[segments.length - 1].endX,
      segments,
    });
  }

  return visualLines;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** Merge horizontal segment intervals across lines to discover table columns. */
function computeColumnBands(lines: VisualLine[]): ColumnBand[] {
  const intervals: ColumnBand[] = [];
  for (const line of lines) {
    for (const seg of line.segments) {
      intervals.push({ start: seg.x, end: seg.endX });
    }
  }
  if (intervals.length === 0) return [];
  intervals.sort((a, b) => a.start - b.start);

  const bands: ColumnBand[] = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const cur = intervals[i];
    const last = bands[bands.length - 1];
    if (cur.start < last.end - 0.5) {
      last.end = Math.max(last.end, cur.end);
    } else {
      bands.push({ ...cur });
    }
  }
  return bands;
}

function bestBandForSegment(seg: TextSegment, bands: ColumnBand[]): number {
  let bestIdx = 0;
  let bestScore = -Infinity;
  const segCenter = (seg.x + seg.endX) / 2;
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    const overlap = Math.min(seg.endX, b.end) - Math.max(seg.x, b.start);
    const bandCenter = (b.start + b.end) / 2;
    const score = overlap > 0 ? overlap : -Math.abs(segCenter - bandCenter);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/** Check whether a 1-segment line sits cleanly inside a single column band of an adjacent table. */
function fitsSingleColumn(line: VisualLine, bands: ColumnBand[], requireIndentedCol: boolean): boolean {
  if (line.segments.length !== 1 || bands.length < 2) return false;
  const seg = line.segments[0];
  if (requireIndentedCol && seg.x < bands[1].start - 18) return false;

  // Must not span across multiple column bands.
  let overlapped = 0;
  for (const b of bands) {
    if (Math.min(seg.endX, b.end) > Math.max(seg.x, b.start)) overlapped++;
  }
  return overlapped <= 1;
}

/**
 * Identify contiguous ranges of lines that form multi-column tables.
 * Allows 1-segment wrapped cell lines inside the table while keeping full-width prose outside.
 */
function findTableRanges(lines: VisualLine[]): Array<{ start: number; end: number; bands: ColumnBand[] }> {
  const ranges: Array<{ start: number; end: number; bands: ColumnBand[] }> = [];
  let i = 0;

  while (i < lines.length) {
    if (lines[i].segments.length < 2) {
      i++;
      continue;
    }

    // Grow forward across multi-column lines and narrow single-column continuation lines.
    let end = i;
    let multiCount = 1;
    let bands = computeColumnBands(lines.slice(i, end + 1));

    while (end + 1 < lines.length) {
      const next = lines[end + 1];
      const dy = next.y - lines[end].y;
      const maxGap = Math.max(next.fontSize, lines[end].fontSize) * 3.0;
      if (dy > maxGap) break;

      if (next.segments.length >= 2) {
        const candidateBands = computeColumnBands(lines.slice(i, end + 2));
        if (candidateBands.length < 2) break;
        bands = candidateBands;
        end++;
        multiCount++;
        continue;
      }

      // Single-segment line: only keep if it fits inside one column of the table so far.
      if (bands.length >= 2 && fitsSingleColumn(next, bands, false)) {
        end++;
        continue;
      }
      break;
    }

    // Trim trailing 1-segment lines if they look like prose/footer after the table ended.
    while (end > i && lines[end].segments.length === 1 && !fitsSingleColumn(lines[end], bands, false)) {
      end--;
    }

    if (multiCount >= 2 && bands.length >= 2) {
      // Pull in an immediately preceding indented 1-segment line (e.g., top line of a wrapped header cell).
      let start = i;
      if (start > 0) {
        const prev = lines[start - 1];
        const dy = lines[start].y - prev.y;
        if (dy <= Math.max(prev.fontSize, lines[start].fontSize) * 2.0 && fitsSingleColumn(prev, bands, true)) {
          start--;
          bands = computeColumnBands(lines.slice(start, end + 1));
        }
      }
      ranges.push({ start, end, bands });
      i = end + 1;
    } else {
      i++;
    }
  }

  return ranges;
}

function escapePipe(cell: string): string {
  return cell.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}

/** Merge visually wrapped table lines into logical rows and render as a Markdown pipe table. */
function formatTableBlock(lines: VisualLine[], bands: ColumnBand[]): string {
  const numCols = bands.length;
  const gridLines = lines.map((line) => {
    const cells = Array<string>(numCols).fill('');
    for (const seg of line.segments) {
      const col = bestBandForSegment(seg, bands);
      cells[col] = cells[col] ? `${cells[col]} ${seg.text}` : seg.text;
    }
    return { y: line.y, fontSize: line.fontSize, cells };
  });

  // Detect whether column 0 uses numbered rows (e.g., "1. Pengajuan", "2. Verifikasi &").
  const col0NumberedCount = gridLines.slice(1).filter((g) => ROW_NUMBER_START.test(g.cells[0])).length;
  const numberedCol0 = col0NumberedCount >= 2;

  const dys: number[] = [];
  for (let i = 1; i < gridLines.length; i++) {
    dys.push(gridLines[i].y - gridLines[i - 1].y);
  }
  const baseDy = median(dys) || 12;

  const rows: string[][] = [];
  for (let i = 0; i < gridLines.length; i++) {
    const cur = gridLines[i];
    if (rows.length === 0) {
      rows.push([...cur.cells]);
      continue;
    }

    const prevLine = gridLines[i - 1];
    const dy = cur.y - prevLine.y;
    const hasCol0 = Boolean(cur.cells[0]);
    const otherColsCount = cur.cells.slice(1).filter(Boolean).length;

    let startsNewRow = false;
    if (numberedCol0) {
      if (ROW_NUMBER_START.test(cur.cells[0])) {
        startsNewRow = true;
      } else if (rows.length === 1 && !ROW_NUMBER_START.test(rows[0][0]) && hasCol0 && otherColsCount >= 1) {
        // Second line of header vs first data row when header had an orphaned top line above it.
        const prevRowEmptyCols = rows[0].filter((c) => !c).length;
        const curFilledWherePrevEmpty = cur.cells.some((c, idx) => Boolean(c) && !rows[0][idx]);
        startsNewRow = !(prevRowEmptyCols >= 2 && curFilledWherePrevEmpty);
      }
    } else if (hasCol0) {
      const prevRow = rows[rows.length - 1];
      const curFilledWherePrevEmpty = cur.cells.some((c, idx) => Boolean(c) && !prevRow[idx]);
      if (rows.length === 1 && prevRow.filter((c) => !c).length >= 2 && curFilledWherePrevEmpty) {
        startsNewRow = false;
      } else {
        startsNewRow = otherColsCount >= 1 || dy > baseDy * 1.25 || /[.!?:)]$/.test(prevRow[0]);
      }
    }

    if (startsNewRow) {
      rows.push([...cur.cells]);
    } else {
      const target = rows[rows.length - 1];
      for (let c = 0; c < numCols; c++) {
        if (cur.cells[c]) {
          target[c] = target[c] ? `${target[c]} ${cur.cells[c]}` : cur.cells[c];
        }
      }
    }
  }

  // Drop columns that ended up empty across all rows.
  const activeCols: number[] = [];
  for (let c = 0; c < numCols; c++) {
    if (rows.some((r) => Boolean(r[c]?.trim()))) activeCols.push(c);
  }
  if (activeCols.length < 2 || rows.length < 2) {
    return rows.map((r) => r.filter(Boolean).join(' ')).join('\n');
  }

  const header = `| ${activeCols.map((c) => escapePipe(rows[0][c] || '')).join(' | ')} |`;
  const sep = `| ${activeCols.map(() => '---').join(' | ')} |`;
  const body = rows.slice(1).map((r) => `| ${activeCols.map((c) => escapePipe(r[c] || '')).join(' | ')} |`);
  return [header, sep, ...body].join('\n');
}

/** Decide whether prose line `prev` wraps softly into `next` and should be joined with a space. */
function shouldUnwrapProse(prev: VisualLine, next: VisualLine, typicalLineWidth: number, medianLineGap: number): boolean {
  const prevText = prev.segments.map((s) => s.text).join(' ').trim();
  const nextText = next.segments.map((s) => s.text).join(' ').trim();
  if (!prevText || !nextText) return false;

  const dy = next.y - prev.y;
  const maxSingleGap = Math.max(medianLineGap * 1.45, Math.max(prev.fontSize, next.fontSize) * 1.65);
  if (dy > maxSingleGap) return false;

  if (Math.abs(prev.fontSize - next.fontSize) > 1.2) return false;
  if (/[.!?:;]$/.test(prevText)) return false;
  if (LIST_OR_HEADING_START.test(nextText)) return false;

  const prevWidth = prev.maxX - prev.minX;
  const reachesMargin = typicalLineWidth > 0 && prevWidth >= typicalLineWidth * 0.62;
  const grammaticalContinuation = /^[a-z(\[,&–-]/.test(nextText);
  return reachesMargin || grammaticalContinuation;
}

function formatProseBlock(lines: VisualLine[], typicalLineWidth: number, medianLineGap: number): string {
  if (lines.length === 0) return '';
  const lineTexts = lines.map((l) => l.segments.map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim());

  const out: string[] = [lineTexts[0]];
  for (let i = 1; i < lines.length; i++) {
    const prev = lines[i - 1];
    const cur = lines[i];
    if (shouldUnwrapProse(prev, cur, typicalLineWidth, medianLineGap)) {
      out[out.length - 1] = `${out[out.length - 1]} ${lineTexts[i]}`;
    } else {
      const dy = cur.y - prev.y;
      const paraGap = Math.max(medianLineGap * 1.55, Math.max(prev.fontSize, cur.fontSize) * 1.8);
      out.push(dy > paraGap ? `\n${lineTexts[i]}` : lineTexts[i]);
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

/** Reconstruct clean paragraphs and Markdown tables for a single page from positioned PDF text runs. */
export function reconstructPageText(runs: PdfTextRun[]): string {
  const lines = buildVisualLines(runs);
  if (lines.length === 0) return '';

  const proseWidths = lines.filter((l) => l.segments.length === 1).map((l) => l.maxX - l.minX);
  const typicalLineWidth = proseWidths.length ? Math.max(...proseWidths) : Math.max(...lines.map((l) => l.maxX - l.minX));
  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const dy = lines[i].y - lines[i - 1].y;
    if (dy > 0 && dy < lines[i].fontSize * 2.5) gaps.push(dy);
  }
  const medianLineGap = median(gaps) || 14;

  const tableRanges = findTableRanges(lines);
  const parts: string[] = [];
  let cursor = 0;

  for (const range of tableRanges) {
    if (cursor < range.start) {
      const prose = formatProseBlock(lines.slice(cursor, range.start), typicalLineWidth, medianLineGap);
      if (prose) parts.push(prose);
    }
    parts.push(formatTableBlock(lines.slice(range.start, range.end + 1), range.bands));
    cursor = range.end + 1;
  }

  if (cursor < lines.length) {
    const prose = formatProseBlock(lines.slice(cursor), typicalLineWidth, medianLineGap);
    if (prose) parts.push(prose);
  }

  return parts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

function splitMarkdownRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isMarkdownTableBlock(block: string): boolean {
  const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.length >= 2 && lines[0].startsWith('|') && /^\|(?:\s*---\s*\|)+$/.test(lines[1]);
}

/** Join reconstructed pages into a single SOP document string, merging tables that span page breaks. */
export function reconstructPdfDocumentText(pages: PdfTextRun[][]): string {
  const pageBlocks: string[] = [];
  for (const runs of pages) {
    const pageText = reconstructPageText(runs);
    if (!pageText) continue;
    for (const block of pageText.split(/\n{2,}/)) {
      const trimmed = block.trim();
      if (!trimmed) continue;
      const prev = pageBlocks[pageBlocks.length - 1];
      if (prev && isMarkdownTableBlock(prev) && isMarkdownTableBlock(trimmed)) {
        const prevLines = prev.split('\n').map((l) => l.trim()).filter(Boolean);
        const nextLines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
        const prevCols = splitMarkdownRow(prevLines[0]);
        const nextCols = splitMarkdownRow(nextLines[0]);
        if (prevCols.length === nextCols.length) {
          const sameHeader = prevCols.every((c, i) => c.toLowerCase() === nextCols[i].toLowerCase());
          const bodyToAppend = sameHeader ? nextLines.slice(2) : [nextLines[0], ...nextLines.slice(2)];
          pageBlocks[pageBlocks.length - 1] = [...prevLines, ...bodyToAppend].join('\n');
          continue;
        }
      }
      pageBlocks.push(trimmed);
    }
  }
  return pageBlocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}
