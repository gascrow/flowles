import type { ProcessElement, SOPProcessExtraction } from '../types/process';
import { analyzeApprovals } from './approvals';

/**
 * Kepatuhan pengendalian intern: checks an SOP against internal-control principles (the control
 * activities of SPIP, PP 60/2008: separation of functions, authorisation of important transactions)
 * and public-service standards (UU 25/2009: a completion time for each service), plus rules the
 * organisation sets itself in Admin > Aturan Kepatuhan. Computed by code from the process, no AI.
 * A notation validator cannot see these: the diagram can be valid BPMN and still let one person
 * submit and approve their own request.
 */

export type ComplianceRuleKind = 'requiredApprover' | 'minApprovals' | 'separateTasks';

/** A rule the organisation adds (Admin > Aturan Kepatuhan). */
export interface OrgRule {
  id: string;
  name: string;
  /** Comma-separated keywords matched against the process name and SOP text; empty applies to every SOP. */
  when: string;
  kind: ComplianceRuleKind;
  /** requiredApprover: the position that must approve (e.g. "Kepala Bagian Keuangan"). */
  approver?: string;
  /** minApprovals: approvals by different positions on the main path. */
  min?: number;
  /** separateTasks: steps matching these keywords must be done by different positions. */
  tasksA?: string;
  tasksB?: string;
  severity: 'error' | 'warning';
  /** Where the rule comes from (regulation, internal policy). */
  basis?: string;
}

export interface ComplianceFinding {
  ruleId: string;
  severity: 'error' | 'warning';
  title: string;
  message: string;
  elementIds: string[];
  basis: string;
  /** Change request for the assistant; applied only after the user confirms in the chat. */
  instruction?: string;
}

export interface ComplianceReport {
  findings: ComplianceFinding[];
  errors: number;
  warnings: number;
  /** Built-in principles and organisation rules that were checked. */
  checked: number;
  passed: string[];
}

const SPIP = 'PP 60/2008 tentang SPIP, Pasal 18: pemisahan fungsi dan otorisasi atas transaksi dan kejadian penting';
const LAYANAN = 'UU 25/2009 tentang Pelayanan Publik, Pasal 21: standar pelayanan memuat jangka waktu penyelesaian';

/** Steps that prepare or submit what someone else must check. */
const MAKER = /\b(mengajukan|ajukan|pengajuan|membuat|buat|menyusun|susun|mengisi|isi|menginput|input|mengusulkan|usulkan|menyiapkan|siapkan|merekam|mendaftarkan|daftarkan|memohon|melakukan\s+pembayaran|membayar|bayar|mencairkan)\b/i;
/** Steps that authorise. A decision task that only checks completeness is not an authorisation by itself. */
const AUTHORISE = /\b(setujui|menyetujui|persetujuan|sahkan|mengesahkan|pengesahan|tanda\s*tangan|tandatangani|menandatangani|otorisasi|approve|acc|memutuskan|putuskan|menetapkan|tetapkan|verifikasi|memverifikasi)\b/i;
const NEGATIVE_END = /\b(tolak|ditolak|batal|dibatalkan|dikembalikan|kembali|gagal|tidak|pengingat|eskalasi|diingatkan|revisi)\b/i;

const norm = (s: string | undefined) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const sameActor = (a?: string, b?: string) => Boolean(norm(a) && norm(a) === norm(b));
const keywords = (s: string | undefined) => (s || '').split(',').map(norm).filter(Boolean);
const mentions = (text: string, keys: string[]) => keys.some((k) => ` ${text} `.includes(` ${k} `) || text.includes(k));

function graph(process: SOPProcessExtraction) {
  const out = new Map<string, string[]>();
  for (const f of process.flows) out.set(f.sourceRef, [...(out.get(f.sourceRef) || []), f.targetRef]);
  /** Nodes reachable from `from` over sequence flows, never entering `blocked`. */
  const reach = (from: string[], blocked = new Set<string>()): Set<string> => {
    const seen = new Set<string>();
    const stack = from.filter((id) => !blocked.has(id));
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const t of out.get(id) || []) if (!blocked.has(t) && !seen.has(t)) stack.push(t);
    }
    return seen;
  };
  return { out, reach };
}

/** The user task that a gateway right after `taskId` decides on (task → [timer] → gateway with ≥ 2 exits). */
function hasRejectPath(process: SOPProcessExtraction, taskId: string): boolean {
  const byId = new Map(process.elements.map((e) => [e.id, e]));
  let cur = taskId;
  for (let i = 0; i < 4; i++) {
    const next = process.flows.filter((f) => f.sourceRef === cur);
    if (next.length !== 1) return false;
    const el = byId.get(next[0].targetRef);
    if (!el) return false;
    if (el.type === 'exclusiveGateway') return process.flows.filter((f) => f.sourceRef === el.id).length >= 2;
    if (el.type !== 'intermediateTimerEvent') return false;
    cur = el.id;
  }
  return false;
}

export function checkCompliance(process: SOPProcessExtraction, orgRules: OrgRule[] = []): ComplianceReport {
  const findings: ComplianceFinding[] = [];
  const passed: string[] = [];
  const tasks = process.elements.filter((e) => e.type === 'userTask' || e.type === 'manualTask');
  const approvals = analyzeApprovals(process);
  const approvalIds = new Set(approvals.approvals.map((a) => a.id));
  const authorise = tasks.filter((t) => AUTHORISE.test(t.name || ''));
  const makers = tasks.filter((t) => MAKER.test(t.name || '') && !AUTHORISE.test(t.name || ''));
  const { reach } = graph(process);
  const starts = process.elements.filter((e) => e.type === 'startEvent').map((e) => e.id);
  const label = (t: ProcessElement) => `"${t.name}"${t.actor ? ` (${t.actor})` : ''}`;

  // 1. Separation of functions: whoever prepares or submits must not authorise it later.
  const sod: ComplianceFinding[] = [];
  for (const m of makers) {
    const after = reach([m.id]);
    for (const a of authorise) {
      if (a.id === m.id || !after.has(a.id) || !sameActor(m.actor, a.actor)) continue;
      sod.push({
        ruleId: 'sod',
        severity: 'error',
        title: 'Pemisahan tugas dilanggar',
        message: `${m.actor} mengerjakan ${label(m)} lalu juga ${label(a)}. Orang yang mengajukan atau menyiapkan tidak boleh menyetujui hasilnya sendiri.`,
        elementIds: [m.id, a.id],
        basis: SPIP,
        instruction: `Langkah "${a.name}" (id ${a.id}) dikerjakan oleh jabatan yang sama dengan langkah "${m.name}" (id ${m.id}), yaitu ${m.actor}. Pindahkan langkah "${a.name}" ke jabatan atasan atau jabatan lain yang berwenang (lane berbeda) sesuai SOP, agar pengaju dan penyetuju terpisah. Jangan ubah langkah lain.`,
      });
    }
  }
  findings.push(...sod);
  if (!sod.length) passed.push('Pengaju dan penyetuju dipegang jabatan berbeda');

  // 2. Two authorisation layers by the same position on one path add delay without adding control.
  const dup: ComplianceFinding[] = [];
  for (let i = 0; i < authorise.length; i++) {
    for (let j = 0; j < authorise.length; j++) {
      const a = authorise[i];
      const b = authorise[j];
      if (i === j || !sameActor(a.actor, b.actor) || !reach([a.id]).has(b.id) || reach([b.id]).has(a.id)) continue;
      dup.push({
        ruleId: 'double-layer',
        severity: 'warning',
        title: 'Lapis persetujuan berulang oleh jabatan yang sama',
        message: `${a.actor} menyetujui dua kali di jalur yang sama: ${label(a)} lalu ${label(b)}. Lapis kedua menambah waktu tanpa menambah pengendalian.`,
        elementIds: [a.id, b.id],
        basis: SPIP,
        instruction: `Jabatan ${a.actor} menyetujui dua kali di jalur yang sama: "${a.name}" (id ${a.id}) dan "${b.name}" (id ${b.id}). Usulkan penggabungan kedua langkah itu menjadi satu persetujuan, atau pindahkan salah satunya ke jabatan lain bila SOP mewajibkan dua lapis. Jelaskan alasannya.`,
      });
    }
  }
  findings.push(...dup);
  if (!dup.length) passed.push('Tidak ada lapis persetujuan ganda oleh jabatan yang sama');

  // 3. No path may reach a successful end without passing an approval.
  // Approval steps that are controls: deciding or authorising steps, not the maker's own preparation.
  const controls = new Set(tasks.filter((t) => (approvalIds.has(t.id) || AUTHORISE.test(t.name || '')) && !MAKER.test(t.name || '')).map((t) => t.id));
  if (controls.size) {
    const reachable = reach(starts, controls);
    const bypass = process.elements.filter((e) => e.type === 'endEvent' && reachable.has(e.id) && !NEGATIVE_END.test(e.name || ''));
    for (const end of bypass) {
      findings.push({
        ruleId: 'bypass',
        severity: 'error',
        title: 'Ada jalur tanpa persetujuan',
        message: `Proses bisa sampai di akhir "${end.name}" tanpa melewati satu pun langkah persetujuan.`,
        elementIds: [end.id],
        basis: SPIP,
        instruction: `Ada jalur dari awal proses ke akhir "${end.name}" (id ${end.id}) yang tidak melewati langkah persetujuan mana pun. Perbaiki alurnya agar setiap jalur menuju akhir yang berhasil melewati persetujuan yang berwenang. Jangan hapus langkah yang ada.`,
      });
    }
    if (!bypass.length) passed.push('Setiap jalur yang berhasil melewati persetujuan');
  }

  // 4. An approver who cannot reject is not an approval.
  const stamp = authorise.filter((t) => !hasRejectPath(process, t.id) && /setuju|menyetujui|sah|otorisasi|approve|\bacc\b|putus|tetap/i.test(t.name || ''));
  for (const t of stamp) {
    findings.push({
      ruleId: 'no-reject',
      severity: 'warning',
      title: 'Persetujuan tanpa jalur penolakan',
      message: `${label(t)} tidak diikuti keputusan, jadi penyetuju tidak bisa menolak atau mengembalikan.`,
      elementIds: [t.id],
      basis: SPIP,
      instruction: `Langkah persetujuan "${t.name}" (id ${t.id}) tidak punya jalur penolakan. Tambahkan gateway keputusan setelahnya dengan jalur "Disetujui" (lanjut seperti sekarang) dan "Ditolak" (dikembalikan ke pengaju disertai alasan, atau proses selesai), sesuai SOP. Jangan ubah langkah lain.`,
    });
  }
  if (!stamp.length && authorise.length) passed.push('Setiap persetujuan bisa menolak');

  // 5. Every approval needs a completion time (public-service standard).
  for (const a of approvals.withoutSla) {
    findings.push({
      ruleId: 'deadline',
      severity: 'warning',
      title: 'Persetujuan tanpa batas waktu',
      message: `"${a.name}"${a.actor ? ` (${a.actor})` : ''} belum punya batas waktu.`,
      elementIds: [a.id],
      basis: LAYANAN,
      instruction: `Langkah "${a.name}" (id ${a.id}) belum punya batas waktu. Tambahkan batas waktu sesuai SOP atau peraturan sebagai timer pengingat non-interrupting pada langkah itu. Bila SOP tidak menyebutkannya, tanyakan dulu kepada saya berapa lama batasnya.`,
    });
  }
  if (!approvals.withoutSla.length && approvals.approvals.length) passed.push('Setiap persetujuan punya batas waktu');

  // 6. Organisation rules.
  const text = norm(`${process.processName} ${process.sopNarrative || ''}`);
  let orgChecked = 0;
  for (const rule of orgRules) {
    const when = keywords(rule.when);
    if (when.length && !mentions(text, when)) continue;
    orgChecked++;
    const basis = rule.basis?.trim() || `Aturan organisasi: ${rule.name}`;
    if (rule.kind === 'requiredApprover' && rule.approver) {
      const ok = authorise.concat(tasks.filter((t) => approvalIds.has(t.id))).some((t) => norm(t.actor).includes(norm(rule.approver)));
      if (ok) passed.push(rule.name);
      else
        findings.push({
          ruleId: `org:${rule.id}`,
          severity: rule.severity,
          title: rule.name,
          message: `SOP ini wajib disetujui ${rule.approver}, tetapi tidak ada langkah persetujuan oleh jabatan itu.`,
          elementIds: [],
          basis,
          instruction: `Menurut aturan organisasi "${rule.name}", SOP ini wajib disetujui oleh ${rule.approver}. Tambahkan langkah persetujuan oleh ${rule.approver} (lane sendiri) di tempat yang tepat sebelum proses dinyatakan selesai, dengan jalur disetujui dan ditolak. Jangan ubah langkah lain.`,
        });
    }
    if (rule.kind === 'minApprovals' && rule.min) {
      const layers = approvals.layerActors.length;
      if (layers >= rule.min) passed.push(rule.name);
      else
        findings.push({
          ruleId: `org:${rule.id}`,
          severity: rule.severity,
          title: rule.name,
          message: `Butuh persetujuan minimal ${rule.min} jabatan berbeda; jalur utama baru ${layers} (${approvals.layerActors.join(', ') || 'tidak ada'}).`,
          elementIds: approvals.layerPath.map((a) => a.id),
          basis,
          instruction: `Menurut aturan organisasi "${rule.name}", SOP ini butuh persetujuan minimal ${rule.min} jabatan berbeda, sedangkan jalur utama baru ${layers}. Tanyakan kepada saya jabatan mana yang perlu ditambahkan sebagai penyetuju sebelum mengubah diagram.`,
        });
    }
    if (rule.kind === 'separateTasks') {
      const a = keywords(rule.tasksA);
      const b = keywords(rule.tasksB);
      const setA = tasks.filter((t) => mentions(norm(t.name), a));
      const setB = tasks.filter((t) => mentions(norm(t.name), b));
      const clash = setA.flatMap((x) => setB.filter((y) => y.id !== x.id && sameActor(x.actor, y.actor)).map((y) => [x, y] as const));
      if (!clash.length) passed.push(rule.name);
      for (const [x, y] of clash) {
        findings.push({
          ruleId: `org:${rule.id}`,
          severity: rule.severity,
          title: rule.name,
          message: `${label(x)} dan ${label(y)} dikerjakan jabatan yang sama (${x.actor}).`,
          elementIds: [x.id, y.id],
          basis,
          instruction: `Menurut aturan organisasi "${rule.name}", langkah "${x.name}" (id ${x.id}) dan "${y.name}" (id ${y.id}) harus dikerjakan jabatan berbeda, tetapi keduanya oleh ${x.actor}. Pindahkan salah satunya ke jabatan lain yang berwenang sesuai SOP. Jangan ubah langkah lain.`,
        });
      }
    }
  }

  return {
    findings,
    errors: findings.filter((f) => f.severity === 'error').length,
    warnings: findings.filter((f) => f.severity === 'warning').length,
    checked: 5 + orgChecked,
    passed,
  };
}

/** Example rules an admin can start from (shown in Admin > Aturan Kepatuhan). */
export const EXAMPLE_RULES: Omit<OrgRule, 'id'>[] = [
  { name: 'Pengadaan disetujui minimal 2 jabatan', when: 'pengadaan, pembelian', kind: 'minApprovals', min: 2, severity: 'error', basis: 'Kebijakan internal pengadaan' },
  { name: 'Pembayaran disetujui Kepala Bagian Keuangan', when: 'pembayaran, pencairan, keuangan', kind: 'requiredApprover', approver: 'Kepala Bagian Keuangan', severity: 'error', basis: 'Kebijakan internal keuangan' },
  { name: 'Pembuat dan penyetuju pembayaran terpisah', when: 'pembayaran, pencairan', kind: 'separateTasks', tasksA: 'membayar, mencairkan, membuat', tasksB: 'menyetujui, mengesahkan', severity: 'error', basis: 'PP 60/2008 (SPIP): pemisahan fungsi' },
];
