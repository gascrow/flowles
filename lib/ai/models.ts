/** Models a user may pick in the chat: the admin's main + backup models (Admin > Koneksi AI). */
export interface ModelOption {
  id: string;
  label: string;
  source: 'cloud' | 'onprem';
  available: boolean;
}

/** "models/gemini-3.5-flash-lite" → "Gemini 3.5 Flash Lite"; local ids like "qwen2.5:7b" stay as they are. */
export function modelLabel(id: string): string {
  const name = id.replace(/^models\//, '');
  if (/^(gemini|gpt|claude)/i.test(name)) {
    return name
      .split('-')
      .map((part) => (/^\d/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
      .join(' ')
      .replace(/^Gpt/, 'GPT');
  }
  return name;
}

/** Put the user's chosen model first when the admin allows it; otherwise keep the admin's order. */
export function orderModels(allowed: string[], preferred: unknown): string[] {
  const list = Array.from(new Set(allowed.filter(Boolean)));
  if (typeof preferred !== 'string' || !list.includes(preferred)) return list;
  return [preferred, ...list.filter((m) => m !== preferred)];
}
