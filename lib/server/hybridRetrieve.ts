/**
 * Hybrid retrieval: Okapi BM25 on loaded reference docs + dense Knowledge query from the backend,
 * merged via Reciprocal Rank Fusion (RRF, k=60).
 */
import { backendFetch } from './backendProxy';
import { retrieveSources } from '../references/retrieve';
import type { ReferenceDoc, ReferenceSource } from '../references/retrieve';

/** Merge rank lists with Reciprocal Rank Fusion (k=60). */
function rrfMerge(lists: ReferenceSource[][], k = 60): ReferenceSource[] {
  const scores = new Map<string, number>();
  // Key on docId + first 100 chars so the same chunk from two retrieval systems deduplicates.
  const getKey = (s: ReferenceSource) => `${s.docId}::${s.text.slice(0, 100)}`;
  const items = new Map<string, ReferenceSource>();
  for (const list of lists) {
    list.forEach((item, rank) => {
      const itemKey = getKey(item);
      scores.set(itemKey, (scores.get(itemKey) ?? 0) + 1 / (k + rank + 1));
      if (!items.has(itemKey)) items.set(itemKey, item);
    });
  }
  return Array.from(items.entries())
    .sort((a, b) => (scores.get(b[0]) ?? 0) - (scores.get(a[0]) ?? 0))
    .map(([, item]) => item);
}

/** Query Knowledge collections for dense (embedding) results via the backend retrieval router. */
async function queryKnowledgeDense(
  knowledgeIds: string[],
  query: string,
  k: number,
  token: string,
): Promise<ReferenceSource[]> {
  if (!knowledgeIds.length) return [];
  const r = await backendFetch('/api/v1/retrieval/query/collection', {
    method: 'POST',
    token,
    body: { collection_names: knowledgeIds, query, k, hybrid: true },
    timeoutMs: 20_000,
  });
  if (!r.ok) return [];
  const sources: ReferenceSource[] = [];
  const docs: string[][] = r.data?.documents ?? [];
  const metas: Array<Record<string, unknown>>[] = r.data?.metadatas ?? [];
  docs.forEach((group, gi) => {
    group.forEach((text, di) => {
      const meta = metas[gi]?.[di] ?? {};
      sources.push({
        id: `D${sources.length + 1}`,
        docId: String(meta.knowledge_id ?? knowledgeIds[0] ?? 'k'),
        title: String(meta.name ?? meta.source ?? 'Knowledge'),
        locator: String(meta.source ?? ''),
        text,
      });
    });
  });
  return sources;
}

/** Hybrid retrieval: Okapi BM25 (local docs) + backend dense Knowledge, merged via RRF. */
export async function hybridRetrieve(opts: {
  query: string;
  docs: ReferenceDoc[];
  knowledgeIds?: string[];
  token: string;
  k?: number;
  signal?: AbortSignal;
}): Promise<ReferenceSource[]> {
  const { query, docs, knowledgeIds = [], token, k = 5 } = opts;
  const lists: ReferenceSource[][] = [];
  if (docs.length) {
    const bm25 = retrieveSources(query, docs, k * 2);
    if (bm25.length) lists.push(bm25);
  }
  if (knowledgeIds.length) {
    const dense = await queryKnowledgeDense(knowledgeIds.slice(0, 5), query, k * 2, token);
    if (dense.length) lists.push(dense);
  }
  if (!lists.length) return [];
  const merged = rrfMerge(lists);
  // Re-number after merge for stable [R1], [R2]... markers used in prompts.
  return merged.slice(0, k).map((s, i) => ({ ...s, id: `R${i + 1}` }));
}
