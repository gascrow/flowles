import { backendFetch } from './backendProxy';
import type { ReferenceDoc } from '../references/retrieve';
import { protectSopText } from './sopPrivacy';

/** At most this many documents are searched per request. */
export const MAX_REFERENCE_DOCS = 5;

/**
 * Load the user's chosen reference documents with the user's own token, so the backend enforces
 * ownership (ids of other users' documents simply fail). Unknown or foreign ids are skipped.
 */
export async function loadReferenceDocs(ids: unknown, token: string): Promise<ReferenceDoc[]> {
  if (!Array.isArray(ids)) return [];
  const wanted = Array.from(new Set(ids.filter((id): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{8,100}$/.test(id)))).slice(
    0,
    MAX_REFERENCE_DOCS
  );
  const docs = await Promise.all(
    wanted.map(async (id) => {
      const r = await backendFetch(`/api/v1/references/${encodeURIComponent(id)}`, { token });
      return r.ok && typeof r.data?.text === 'string' ? { id, title: String(r.data.title || 'Referensi'), text: r.data.text } : null;
    })
  );
  const protectedDocs: ReferenceDoc[] = [];
  for (const doc of docs) {
    if (!doc) continue;
    protectedDocs.push({
      ...doc,
      title: 'Referensi ' + (protectedDocs.length + 1),
      text: await protectSopText(doc.text),
    });
  }
  return protectedDocs;
}
