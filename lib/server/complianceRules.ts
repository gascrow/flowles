import type { OrgRule } from '../validation/compliance';
import { backendFetch } from './backendProxy';

/**
 * Compliance rules of one user, stored in the backend (owner-only). Every rule must cite a document in
 * that user's Pustaka Referensi; its basis is written from that document's title and the article, so a
 * rule without a real source cannot be saved.
 */
const KINDS = new Set(['requiredApprover', 'minApprovals', 'separateTasks']);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function cleanRule(raw: any): OrgRule | null {
  if (!raw || typeof raw !== 'object' || !KINDS.has(raw.kind)) return null;
  const name = text(raw.name, 120);
  if (!name) return null;
  const rule: OrgRule = {
    id: (text(raw.id, 40) || `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`).replace(/[^A-Za-z0-9_-]/g, '').padEnd(4, '0'),
    name,
    when: text(raw.when, 300),
    kind: raw.kind,
    severity: raw.severity === 'warning' ? 'warning' : 'error',
    referenceId: text(raw.referenceId, 100) || undefined,
    article: text(raw.article, 120) || undefined,
    basis: text(raw.basis, 300) || undefined,
  };
  if (rule.kind === 'requiredApprover') {
    rule.approver = text(raw.approver, 120);
    if (!rule.approver) return null;
  }
  if (rule.kind === 'minApprovals') {
    rule.min = Math.max(1, Math.min(10, Math.round(Number(raw.min) || 0)));
    if (!Number(raw.min)) return null;
  }
  if (rule.kind === 'separateTasks') {
    rule.tasksA = text(raw.tasksA, 300);
    rule.tasksB = text(raw.tasksB, 300);
    if (!rule.tasksA || !rule.tasksB) return null;
  }
  return rule;
}

/** Titles of the user's reference documents, by id. */
async function referenceTitles(token: string): Promise<Map<string, string>> {
  const r = await backendFetch('/api/v1/references/', { token });
  if (!r.ok || !Array.isArray(r.data)) throw new Error('Pustaka Referensi tidak dapat dibaca.');
  return new Map(r.data.map((d: { id: string; title: string }) => [d.id, d.title]));
}

/** The user's rules; a rule whose source document was deleted is dropped (it no longer has a basis). */
export async function readUserRules(token: string): Promise<OrgRule[]> {
  const r = await backendFetch('/api/v1/compliance-rules/', { token });
  if (!r.ok || !Array.isArray(r.data)) return [];
  const titles = await referenceTitles(token).catch(() => null);
  return r.data
    .map((row: { id: string; data: unknown }) => cleanRule({ ...(row.data as object), id: row.id }))
    .filter((rule): rule is OrgRule => Boolean(rule && rule.referenceId && (!titles || titles.has(rule.referenceId))))
    .map((rule) => (titles ? { ...rule, basis: basisOf(titles.get(rule.referenceId!)!, rule.article) } : rule));
}

const basisOf = (title: string, article?: string) => (article ? `${title}, ${article}` : title);

export class RuleError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Replaces the user's rules after checking each one is complete and cites one of their documents. */
export async function writeUserRules(token: string, raw: unknown[]): Promise<OrgRule[]> {
  const rules = raw.map(cleanRule);
  const bad = rules.findIndex((r) => !r);
  if (bad >= 0) throw new RuleError(400, `Aturan ke-${bad + 1} belum lengkap (nama dan isian sesuai jenis aturan wajib diisi).`);
  const titles = await referenceTitles(token);
  const missing = (rules as OrgRule[]).findIndex((r) => !r.referenceId || !titles.has(r.referenceId));
  if (missing >= 0) throw new RuleError(400, `Aturan ke-${missing + 1} belum memilih dokumen sumber dari Pustaka Referensi.`);
  const clean = (rules as OrgRule[]).slice(0, 200).map((r) => ({ ...r, basis: basisOf(titles.get(r.referenceId!)!, r.article) }));
  const saved = await backendFetch('/api/v1/compliance-rules/replace', {
    method: 'POST',
    token,
    body: { rules: clean.map(({ id, ...data }) => ({ id, data })) },
  });
  if (!saved.ok) throw new RuleError(saved.status, typeof saved.data?.detail === 'string' ? saved.data.detail : 'Aturan gagal disimpan.');
  return clean;
}
