import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCompliance, type OrgRule } from '../lib/validation/compliance';
import type { SOPProcessExtraction } from '../lib/types/process';

/** Payment SOP with control weaknesses on purpose. */
const weak: SOPProcessExtraction = {
  processName: 'Pembayaran Tagihan Vendor',
  elements: [
    { id: 's', type: 'startEvent', name: 'Tagihan diterima', actor: 'Staf Keuangan' },
    { id: 'buat', type: 'userTask', name: 'Membuat permintaan pembayaran', actor: 'Staf Keuangan' },
    { id: 'cek', type: 'userTask', name: 'Memeriksa kelengkapan tagihan', actor: 'Staf Keuangan' },
    { id: 'g1', type: 'exclusiveGateway', name: 'Nilai di atas 10 juta?' },
    { id: 'acc', type: 'userTask', name: 'Menyetujui pembayaran', actor: 'Staf Keuangan' },
    { id: 'bayar', type: 'userTask', name: 'Membayar tagihan', actor: 'Bendahara' },
    { id: 'e', type: 'endEvent', name: 'Tagihan dibayar' },
  ],
  flows: [
    { id: 'f1', sourceRef: 's', targetRef: 'buat' },
    { id: 'f2', sourceRef: 'buat', targetRef: 'cek' },
    { id: 'f3', sourceRef: 'cek', targetRef: 'g1' },
    { id: 'f4', sourceRef: 'g1', targetRef: 'acc', condition: 'Ya' },
    { id: 'f5', sourceRef: 'g1', targetRef: 'bayar', condition: 'Tidak' },
    { id: 'f6', sourceRef: 'acc', targetRef: 'bayar' },
    { id: 'f7', sourceRef: 'bayar', targetRef: 'e' },
  ],
};

test('separation of functions: the maker approves their own request', () => {
  const r = checkCompliance(weak);
  const sod = r.findings.find((f) => f.ruleId === 'sod')!;
  assert.ok(sod, 'SoD finding');
  assert.deepEqual(sod.elementIds, ['buat', 'acc']);
  assert.match(sod.basis, /PP 60\/2008/);
  assert.match(sod.instruction!, /id acc/);
});

test('a path can reach the successful end without passing an approval', () => {
  const r = checkCompliance(weak);
  // "cek" decides (a gateway follows) so it counts as an approval step; remove that to see the bypass.
  const noCheck: SOPProcessExtraction = {
    ...weak,
    elements: weak.elements.filter((e) => e.id !== 'cek'),
    flows: [...weak.flows.filter((f) => !['f2', 'f3'].includes(f.id)), { id: 'f2b', sourceRef: 'buat', targetRef: 'g1' }],
  };
  assert.equal(r.findings.some((f) => f.ruleId === 'bypass'), false);
  const b = checkCompliance(noCheck).findings.find((f) => f.ruleId === 'bypass');
  assert.ok(b);
  assert.deepEqual(b!.elementIds, ['e']);
});

test('an approval without a reject path and without a deadline is flagged', () => {
  const r = checkCompliance(weak);
  assert.ok(r.findings.some((f) => f.ruleId === 'no-reject' && f.elementIds[0] === 'acc'));
  assert.ok(r.findings.some((f) => f.ruleId === 'deadline' && f.elementIds[0] === 'acc'));
  assert.ok(r.errors >= 1 && r.warnings >= 2);
});

test('organisation rules apply by keyword: required approver, minimum approvers, separate tasks', () => {
  const rules: OrgRule[] = [
    { id: 'a', name: 'Pembayaran disetujui Kepala Bagian Keuangan', when: 'pembayaran', kind: 'requiredApprover', approver: 'Kepala Bagian Keuangan', severity: 'error' },
    { id: 'b', name: 'Minimal 2 penyetuju', when: 'pembayaran', kind: 'minApprovals', min: 2, severity: 'warning' },
    { id: 'c', name: 'Pembuat dan pembayar terpisah', when: 'pembayaran', kind: 'separateTasks', tasksA: 'membuat', tasksB: 'membayar', severity: 'error' },
    { id: 'd', name: 'Tidak berlaku', when: 'pengadaan', kind: 'requiredApprover', approver: 'Direktur', severity: 'error' },
  ];
  const r = checkCompliance(weak, rules);
  const ids = r.findings.map((f) => f.ruleId);
  assert.ok(ids.includes('org:a'));
  assert.ok(ids.includes('org:b'), 'only one position approves');
  assert.ok(!ids.includes('org:c'), 'maker (Staf Keuangan) and payer (Bendahara) differ');
  assert.ok(!ids.includes('org:d'), 'rule for another kind of SOP');
  assert.ok(r.passed.includes('Pembuat dan pembayar terpisah'));
});

test('a well-controlled SOP passes', () => {
  const good: SOPProcessExtraction = {
    processName: 'Pembayaran Tagihan Vendor',
    elements: [
      { id: 's', type: 'startEvent', name: 'Mulai', actor: 'Staf Keuangan' },
      { id: 'buat', type: 'userTask', name: 'Membuat permintaan pembayaran', actor: 'Staf Keuangan' },
      { id: 'acc', type: 'userTask', name: 'Menyetujui pembayaran', actor: 'Kepala Bagian Keuangan', slaDuration: '2 hari' },
      { id: 'g', type: 'exclusiveGateway', name: 'Disetujui?' },
      { id: 'bayar', type: 'userTask', name: 'Membayar tagihan', actor: 'Bendahara' },
      { id: 'ok', type: 'endEvent', name: 'Tagihan dibayar' },
      { id: 'no', type: 'endEvent', name: 'Permintaan ditolak' },
    ],
    flows: [
      { id: 'f1', sourceRef: 's', targetRef: 'buat' },
      { id: 'f2', sourceRef: 'buat', targetRef: 'acc' },
      { id: 'f3', sourceRef: 'acc', targetRef: 'g' },
      { id: 'f4', sourceRef: 'g', targetRef: 'bayar', condition: 'Disetujui' },
      { id: 'f5', sourceRef: 'g', targetRef: 'no', condition: 'Ditolak' },
      { id: 'f6', sourceRef: 'bayar', targetRef: 'ok' },
    ],
  };
  const r = checkCompliance(good, [{ id: 'a', name: 'Pembayaran disetujui Kepala Bagian Keuangan', when: 'pembayaran', kind: 'requiredApprover', approver: 'Kepala Bagian Keuangan', severity: 'error' }]);
  assert.deepEqual(r.findings.map((f) => f.ruleId), []);
  assert.ok(r.passed.length >= 5);
});
