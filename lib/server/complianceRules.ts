import { promises as fs } from 'fs';
import path from 'path';
import type { OrgRule } from '../validation/compliance';

/** Organisation compliance rules (Admin > Aturan Kepatuhan), stored on the server. */
const FILE = path.join(process.cwd(), '.data', 'compliance-rules.json');
const KINDS = new Set(['requiredApprover', 'minApprovals', 'separateTasks']);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function readOrgRules(): Promise<OrgRule[]> {
  try {
    const parsed = JSON.parse(await fs.readFile(FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed.map(cleanRule).filter((r): r is OrgRule => Boolean(r)) : [];
  } catch {
    return [];
  }
}

export function cleanRule(raw: any): OrgRule | null {
  if (!raw || typeof raw !== 'object' || !KINDS.has(raw.kind)) return null;
  const name = text(raw.name, 120);
  if (!name) return null;
  const rule: OrgRule = {
    id: text(raw.id, 40) || `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name,
    when: text(raw.when, 300),
    kind: raw.kind,
    severity: raw.severity === 'warning' ? 'warning' : 'error',
    basis: text(raw.basis, 200) || undefined,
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

export async function writeOrgRules(rules: OrgRule[]): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(rules.slice(0, 100), null, 2), { encoding: 'utf8', mode: 0o600 });
}
