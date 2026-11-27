/** Client for the user's reference library (/api/references). */
export interface ReferenceRow {
  id: string;
  title: string;
  filename?: string | null;
  kind?: string | null;
  size: number;
  pages?: number | null;
  words: number;
  created_at: number;
  updated_at: number;
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Permintaan gagal (${res.status}).`);
  return data as T;
}

export const listReferences = () => call<ReferenceRow[]>('/api/references');

export const getReference = (id: string) =>
  call<ReferenceRow & { text: string }>(`/api/references/${encodeURIComponent(id)}`);

export const createReference = (fields: { title: string; filename?: string; kind?: string; size?: number; pages?: number; text: string }) =>
  call<ReferenceRow>('/api/references', { method: 'POST', body: JSON.stringify(fields) });

export const renameReference = (id: string, title: string) =>
  call<ReferenceRow>(`/api/references/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ title }) });

export const deleteReference = (id: string) => call<boolean>(`/api/references/${encodeURIComponent(id)}`, { method: 'DELETE' });

export interface WebSourceResult {
  url: string;
  title: string;
  hostname: string;
  content: string;
  words: number;
  size: number;
}

export const fetchWebSource = (url: string) =>
  call<WebSourceResult>('/api/fetch-web-source', { method: 'POST', body: JSON.stringify({ url }) });
