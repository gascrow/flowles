import { splitSentences } from './trace';

/**
 * Has the SOP text changed since the diagram was made? Compares the sentences of the text the diagram
 * was built from (process.sopNarrative) with the text in the document panel now.
 */
export interface SopChanges {
  added: string[];
  removed: string[];
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[.;!?]+$/, '').trim();

export function diffSopSentences(diagramText: string | undefined, currentText: string): SopChanges {
  if (!diagramText || !diagramText.trim()) return { added: [], removed: [] };
  const before = splitSentences(diagramText).map((s) => s.text);
  const after = splitSentences(currentText).map((s) => s.text);
  const beforeSet = new Set(before.map(norm));
  const afterSet = new Set(after.map(norm));
  return {
    added: after.filter((s) => norm(s) && !beforeSet.has(norm(s))),
    removed: before.filter((s) => norm(s) && !afterSet.has(norm(s))),
  };
}

/** The SOP line recorded when the process owner accepts a step the AI assumed. */
export function acceptedAssumptionLine(name: string, actor?: string): string {
  return `Klarifikasi: Langkah "${name.trim()}"${actor?.trim() ? ` oleh ${actor.trim()}` : ''} ditambahkan AI dan disetujui pemilik proses.`;
}
