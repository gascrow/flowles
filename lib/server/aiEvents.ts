/**
 * In-memory log of notable AI events (daily quota exhausted, fallback to a backup model, every model
 * failing), shown to admins as notifications. Kept on globalThis so Next.js dev reloads keep it.
 * It covers the time since the server started; it is not persisted.
 */
export type AiEventKind = 'exhausted' | 'fallback' | 'failed' | 'unavailable';

export interface AiEvent {
  kind: AiEventKind;
  model: string;
  detail: string;
  at: number;
}

const MAX_EVENTS = 100;

function store(): AiEvent[] {
  const g = globalThis as any;
  if (!g.__flowlesAiEvents) g.__flowlesAiEvents = [];
  return g.__flowlesAiEvents as AiEvent[];
}

export function recordAiEvent(event: Omit<AiEvent, 'at'> & { at?: number }) {
  const list = store();
  list.push({ ...event, detail: event.detail.slice(0, 200), at: event.at ?? Date.now() });
  if (list.length > MAX_EVENTS) list.splice(0, list.length - MAX_EVENTS);
}

/** Events newer than `sinceMs`, newest first. */
export function recentAiEvents(sinceMs: number): AiEvent[] {
  return store()
    .filter((e) => e.at >= sinceMs)
    .sort((a, b) => b.at - a.at);
}
