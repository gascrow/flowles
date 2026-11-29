import type { SOPProcessExtraction } from '@/lib/types/process';
import type { StoredChatMessage } from '@/lib/chat/history';

/** Diagram row as the Flowles backend returns it (snake_case). */
export interface DiagramRow {
  id: string;
  team_id?: string | null;
  folder_id?: string | null;
  title: string;
  description?: string | null;
  status: 'draft' | 'completed' | 'verified';
  category?: string | null;
  elements_count: number;
  is_starred: boolean;
  is_archived: boolean;
  deleted_at?: number | null;
  has_diagram?: boolean;
  created_at: number;
  updated_at: number;
}

export interface DiagramDetail extends DiagramRow {
  content?: string | null;
  xml?: string | null;
  process?: SOPProcessExtraction | null;
  chat?: StoredChatMessage[] | null;
}

/** Fields the dashboard/editor may write. `null` clears a field on the server. */
export interface DiagramFields {
  id?: string;
  teamId?: string | null;
  folderId?: string | null;
  title?: string;
  description?: string | null;
  content?: string | null;
  xml?: string | null;
  process?: SOPProcessExtraction | null;
  chat?: StoredChatMessage[] | null;
  status?: DiagramRow['status'];
  category?: string | null;
  elementsCount?: number;
  isStarred?: boolean;
  isArchived?: boolean;
  isDeleted?: boolean;
  deletedAt?: number | null;
  createdAt?: number;
}

const FIELD_MAP: Record<string, string> = {
  id: 'id',
  teamId: 'team_id',
  folderId: 'folder_id',
  title: 'title',
  description: 'description',
  content: 'content',
  xml: 'xml',
  process: 'process',
  chat: 'chat',
  status: 'status',
  category: 'category',
  elementsCount: 'elements_count',
  isStarred: 'is_starred',
  isArchived: 'is_archived',
  deletedAt: 'deleted_at',
  createdAt: 'created_at',
};

export function toPayload(fields: DiagramFields): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    const target = FIELD_MAP[key];
    // A key present with `undefined` means "clear it" (e.g. restore sets deletedAt: undefined).
    if (target) out[target] = value === undefined ? null : value;
  }
  if (fields.isDeleted === false) out.deleted_at = null;
  return out;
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

export const listDiagrams = () => call<DiagramRow[]>('/api/diagrams');

export const getDiagram = (id: string) => call<DiagramDetail>(`/api/diagrams/${encodeURIComponent(id)}`);

export const createDiagram = (fields: DiagramFields & { title: string }) =>
  call<DiagramDetail>('/api/diagrams', { method: 'POST', body: JSON.stringify(toPayload(fields)) });

export const updateDiagram = (id: string, fields: DiagramFields) =>
  call<DiagramDetail>(`/api/diagrams/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(toPayload(fields)),
  });

export const deleteDiagram = (id: string) =>
  call<boolean>(`/api/diagrams/${encodeURIComponent(id)}`, { method: 'DELETE' });

/** Server-side copy (list rows have no xml/content, so read the full diagram first). */
export async function copyDiagram(srcId: string, overrides: DiagramFields & { id: string; title: string }) {
  const src = await getDiagram(srcId);
  return createDiagram({
    teamId: src.team_id,
    folderId: src.folder_id,
    description: src.description,
    content: src.content,
    xml: src.xml,
    process: src.process,
    chat: src.chat,
    status: src.status,
    category: src.category,
    elementsCount: src.elements_count,
    isStarred: src.is_starred,
    ...overrides,
  });
}

// ---------- Dashboard folders (stored on the server so they follow the user to any browser) ----------
export interface FolderRow {
  id: string;
  team_id?: string | null;
  parent_id?: string | null;
  name: string;
  created_at: number;
  updated_at: number;
}

export const listFolders = () => call<FolderRow[]>('/api/diagram-folders');

export const saveFolder = (f: { id: string; teamId?: string | null; parentId?: string | null; name: string; createdAt?: number }) =>
  call<FolderRow>('/api/diagram-folders', {
    method: 'POST',
    body: JSON.stringify({ id: f.id, team_id: f.teamId ?? null, parent_id: f.parentId ?? null, name: f.name, created_at: f.createdAt }),
  });

export const updateFolder = (id: string, fields: { name?: string; parentId?: string | null }) =>
  call<FolderRow>(`/api/diagram-folders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      ...(fields.name !== undefined ? { name: fields.name } : {}),
      ...('parentId' in fields ? { parent_id: fields.parentId ?? null } : {}),
    }),
  });

export const deleteFolder = (id: string) => call<boolean>(`/api/diagram-folders/${encodeURIComponent(id)}`, { method: 'DELETE' });
