import type { ChatMessage, SOPProcessExtraction } from '../types/process';
import { attachmentCard, cardsFromStored, type ChatAttachment } from './attachments';
import { sanitizeDiff } from '../bpmn/diff';

/**
 * Chat history is saved with its diagram (`diagram.chat` on the backend). Stored messages are kept
 * small: the full process data of a result message is replaced by its element and flow counts,
 * because the diagram itself is stored next to the chat.
 */
export interface StoredChatMessage {
  id: string;
  sender: ChatMessage['sender'];
  content: string;
  timestamp: string;
  status?: ChatMessage['status'];
  summary?: { elements: number; flows: number };
  action?: ChatMessage['action'];
  actionState?: ChatMessage['actionState'];
  attachments?: ChatAttachment[];
  sources?: ChatMessage['sources'];
  checkpoint?: ChatMessage['checkpoint'];
  diff?: ChatMessage['diff'];
}

/** The backend accepts at most 500 messages per diagram; older ones are dropped first. */
export const MAX_STORED_MESSAGES = 500;

const SENDERS = new Set(['user', 'assistant', 'system']);
const STATUSES = new Set(['idle', 'success', 'error']);
const ACTION_STATES = new Set(['pending', 'done', 'dismissed']);

/** Undo points kept with the stored chat (each holds a copy of the process data). */
export const MAX_STORED_CHECKPOINTS = 10;

export function toStoredChat(messages: ChatMessage[]): StoredChatMessage[] {
  const kept = messages.filter((m) => m.status !== 'extracting' && m.status !== 'converting').slice(-MAX_STORED_MESSAGES);
  const withCheckpoint = kept.filter((m) => m.sender === 'user' && m.checkpoint).map((m) => m.id);
  const keepCheckpoint = new Set(withCheckpoint.slice(-MAX_STORED_CHECKPOINTS));
  return kept
    .map((m) => {
      const out: StoredChatMessage = { id: m.id, sender: m.sender, content: m.content, timestamp: m.timestamp };
      if (m.status) out.status = m.status;
      const summary = m.processData
        ? { elements: m.processData.elements.length, flows: m.processData.flows.length }
        : m.summary;
      if (summary) out.summary = summary;
      if (m.attachments?.length) out.attachments = m.attachments.map(attachmentCard);
      if (m.sources?.length) out.sources = m.sources.map((s) => ({ ...s, excerpt: s.excerpt.slice(0, 500) }));
      if (m.checkpoint && keepCheckpoint.has(m.id)) out.checkpoint = m.checkpoint;
      if (m.diff) out.diff = m.diff;
      if (m.action) {
        out.action = m.action;
        out.actionState = m.actionState || 'pending';
      }
      return out;
    });
}

/** Rebuild chat messages from stored data, skipping anything that is not a well-formed message. */
export function fromStoredChat(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    if (typeof m.id !== 'string' || typeof m.content !== 'string' || !SENDERS.has(m.sender as string)) continue;
    const msg: ChatMessage = {
      id: m.id,
      sender: m.sender as ChatMessage['sender'],
      content: m.content,
      timestamp: typeof m.timestamp === 'string' ? m.timestamp : '',
    };
    if (STATUSES.has(m.status as string)) msg.status = m.status as ChatMessage['status'];
    const s = m.summary as Record<string, unknown> | undefined;
    if (s && Number.isFinite(s.elements) && Number.isFinite(s.flows)) {
      msg.summary = { elements: Number(s.elements), flows: Number(s.flows) };
    }
    const a = m.action as Record<string, unknown> | undefined;
    const action =
      a?.kind === 'generate' && typeof a.sop === 'string'
        ? { kind: 'generate' as const, sop: a.sop }
        : a?.kind === 'refine' && typeof a.instruction === 'string'
          ? { kind: 'refine' as const, instruction: a.instruction, ...(typeof a.sourceText === 'string' ? { sourceText: a.sourceText } : {}) }
          : null;
    if (action) {
      msg.action = action;
      msg.actionState = ACTION_STATES.has(m.actionState as string) ? (m.actionState as ChatMessage['actionState']) : 'pending';
    }
    if (Array.isArray(m.sources)) {
      const sources = (m.sources as any[])
        .filter((s) => s && typeof s.id === 'string' && /^R\d+$/.test(s.id) && typeof s.title === 'string' && typeof s.excerpt === 'string')
        .slice(0, 8)
        .map((s) => ({ id: s.id, title: s.title, locator: typeof s.locator === 'string' ? s.locator : '', excerpt: s.excerpt.slice(0, 500) }));
      if (sources.length) msg.sources = sources;
    }
    const cp = m.checkpoint as Record<string, unknown> | undefined;
    if (msg.sender === 'user' && cp && typeof cp === 'object' && typeof cp.sop === 'string' && typeof cp.title === 'string') {
      const p = cp.process as Record<string, unknown> | null;
      const validProcess = p === null || (p && Array.isArray(p.elements) && Array.isArray(p.flows));
      if (validProcess) msg.checkpoint = { process: p as unknown as SOPProcessExtraction | null, sop: cp.sop, title: cp.title };
    }
    const diff = msg.sender === 'assistant' ? sanitizeDiff(m.diff) : null;
    if (diff) msg.diff = diff;
    const cards = cardsFromStored(m.attachments);
    if (cards.length) msg.attachments = cards;
    out.push(msg);
  }
  return out;
}

/** "baru saja", "5 menit lalu", "kemarin", or a date, for the history list. */
export function relativeTime(epochMs: number, now = Date.now()): string {
  const diff = Math.max(0, now - epochMs);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'baru saja';
  if (min < 60) return `${min} menit lalu`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'kemarin';
  if (days < 7) return `${days} hari lalu`;
  return new Date(epochMs).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
