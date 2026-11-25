/**
 * Files attached to a chat message. Uploading only reads the file: the chat shows a card with the
 * file name, size and a short preview of the extracted text, and the diagram is built only after
 * the user confirms. The full text stays in memory for this session; stored chat keeps the card only.
 */
export interface ChatAttachment {
  id: string;
  name: string;
  kind: string;
  size: number;
  pages?: number;
  words: number;
  /** First lines of the extracted text, for the card. */
  preview: string;
  /** Full extracted text (not stored with the chat history). */
  text?: string;
}

export const MAX_ATTACHMENTS = 3;
/** Combined text sent for one diagram; longer documents are cut with a note. */
export const MAX_COMBINED_CHARS = 60000;

export function previewOf(text: string, maxLines = 5, maxChars = 360): string {
  const lines = text
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, maxLines);
  const joined = lines.join('\n');
  return joined.length > maxChars ? `${joined.slice(0, maxChars).trimEnd()}…` : joined;
}

export function makeAttachment(upload: { id?: unknown; filename?: unknown; content?: unknown; size?: unknown; pages?: unknown }): ChatAttachment | null {
  if (typeof upload.content !== 'string' || !upload.content.trim() || typeof upload.filename !== 'string') return null;
  const text = upload.content.trim();
  const dot = upload.filename.lastIndexOf('.');
  return {
    id: typeof upload.id === 'string' ? upload.id : `att_${Date.now()}`,
    name: upload.filename,
    kind: dot >= 0 ? upload.filename.slice(dot + 1).toLowerCase() : 'txt',
    size: typeof upload.size === 'number' && upload.size >= 0 ? upload.size : text.length,
    pages: typeof upload.pages === 'number' && upload.pages > 0 ? upload.pages : undefined,
    words: text.split(/\s+/).filter(Boolean).length,
    preview: previewOf(text),
    text,
  };
}

/** "245 KB", "1,2 MB". */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** "PDF · 3 halaman · 1.240 kata · 245 KB" */
export function describeAttachment(a: Pick<ChatAttachment, 'kind' | 'pages' | 'words' | 'size'>): string {
  return [
    a.kind.toUpperCase(),
    a.pages ? `${a.pages} halaman` : null,
    `${a.words.toLocaleString('id-ID')} kata`,
    formatSize(a.size),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Text of all attachments as one SOP narrative; several files are separated by their names. */
export function combineAttachmentText(attachments: ChatAttachment[]): { text: string; truncated: boolean } {
  const withText = attachments.filter((a) => a.text && a.text.trim());
  const joined =
    withText.length === 1 ? withText[0].text!.trim() : withText.map((a) => `=== ${a.name} ===\n${a.text!.trim()}`).join('\n\n');
  if (joined.length <= MAX_COMBINED_CHARS) return { text: joined, truncated: false };
  return { text: joined.slice(0, MAX_COMBINED_CHARS), truncated: true };
}

/** The card part of an attachment, as stored with the chat (no full text). */
export function attachmentCard(a: ChatAttachment): ChatAttachment {
  const { text: _text, ...card } = a;
  return card;
}

/** Rebuild stored attachment cards, skipping malformed entries. */
export function cardsFromStored(raw: unknown): ChatAttachment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a) => a && typeof a === 'object' && typeof a.name === 'string' && typeof a.preview === 'string')
    .slice(0, MAX_ATTACHMENTS)
    .map((a) => ({
      id: typeof a.id === 'string' ? a.id : a.name,
      name: a.name,
      kind: typeof a.kind === 'string' ? a.kind : 'txt',
      size: Number.isFinite(a.size) ? Number(a.size) : 0,
      pages: Number.isFinite(a.pages) && a.pages > 0 ? Number(a.pages) : undefined,
      words: Number.isFinite(a.words) ? Number(a.words) : 0,
      preview: a.preview,
    }));
}
