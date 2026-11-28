import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyDeadlineUpdate, diffRegulation, impactOnProcess, splitArticles, wordDiff } from '../lib/references/impact';
import { applySla, slaLine } from '../lib/validation/approvals';
import type { SOPProcessExtraction } from '../lib/types/process';

const root = join(__dirname, '..', '..');
const oldDoc = { id: 'old', title: 'Perbup 12/2025', text: readFileSync(join(root, 'docs/demo/peraturan-cuti-contoh.txt'), 'utf8') };
const newDoc = { id: 'new', title: 'Perbup 3/2026', text: readFileSync(join(root, 'docs/demo/peraturan-cuti-contoh-perubahan.txt'), 'utf8') };

const base: SOPProcessExtraction = {
  processName: 'Pengajuan Cuti Tahunan Pegawai',
  sopNarrative: 'Kepala Bagian menyetujui permohonan cuti.',
  elements: [
    { id: 'start', type: 'startEvent', name: 'Mulai', actor: 'Pegawai' },
    { id: 'periksa', type: 'userTask', name: 'Memeriksa sisa cuti dan kelengkapan', actor: 'Kepala Subbagian Umum' },
    { id: 'setuju', type: 'userTask', name: 'Menyetujui permohonan cuti', actor: 'Kepala Bagian' },
    { id: 'ttd', type: 'userTask', name: 'Menandatangani surat izin cuti', actor: 'Sekretaris Daerah' },
    { id: 'end', type: 'endEvent', name: 'Selesai', actor: 'Pegawai' },
  ],
  flows: [
    { id: 'f1', sourceRef: 'start', targetRef: 'periksa' },
    { id: 'f2', sourceRef: 'periksa', targetRef: 'setuju' },
    { id: 'f3', sourceRef: 'setuju', targetRef: 'ttd' },
    { id: 'f4', sourceRef: 'ttd', targetRef: 'end' },
  ],
};
// The approval step got its deadline from Pasal 5 of the old regulation.
const process = applySla(base, 'setuju', '2 hari kerja', slaLine({ name: 'Menyetujui permohonan cuti', actor: 'Kepala Bagian' }, '2 hari kerja', { locator: 'Pasal 5', title: 'Perbup 12/2025' }))!;

test('articles are split by "Pasal" headings; BAB headings end an article', () => {
  const a = splitArticles(oldDoc.text);
  assert.deepEqual(Array.from(a.keys()), ['Pasal 1', 'Pasal 3', 'Pasal 4', 'Pasal 5', 'Pasal 6', 'Pasal 7']);
  assert.ok(!a.get('Pasal 1')!.includes('BAB'));
});

test('revision diff: changed, added and unchanged articles with their deadlines', () => {
  const d = diffRegulation(oldDoc.text, newDoc.text);
  assert.deepEqual(d.changes.map((c) => `${c.locator}:${c.kind}`), ['Pasal 3:changed', 'Pasal 4:changed', 'Pasal 5:changed', 'Pasal 8:added']);
  const p5 = d.changes.find((c) => c.locator === 'Pasal 5')!;
  assert.deepEqual([p5.deadlinesBefore, p5.deadlinesAfter], [['2 hari kerja'], ['3 hari kerja']]);
  assert.equal(d.unchanged, 3);
  const wd = wordDiff('paling lama 2 (dua) hari', 'paling lama 3 (tiga) hari');
  assert.deepEqual(wd.filter((p) => p.op !== 'same').map((p) => `${p.op}:${p.text}`), ['del:2 (dua)', 'add:3 (tiga)']);
});

test('affected steps: changed deadline, review for a changed article, nothing for unchanged ones', () => {
  const d = diffRegulation(oldDoc.text, newDoc.text);
  const impacts = impactOnProcess(process, oldDoc, newDoc, d);
  const byStep = Object.fromEntries(impacts.map((i) => [i.elementId, i]));
  assert.equal(byStep.setuju.kind, 'deadline');
  assert.equal(byStep.setuju.before, '2 hari kerja');
  assert.equal(byStep.setuju.after, '3 hari kerja');
  assert.equal(byStep.setuju.locator, 'Pasal 5');
  assert.equal(byStep.periksa.kind, 'review', 'Pasal 4 text changed, same deadline');
  assert.equal(byStep.ttd, undefined, 'Pasal 6 did not change');
});

test('applying the new deadline replaces the timer and the old SOP line', () => {
  const d = diffRegulation(oldDoc.text, newDoc.text);
  const impact = impactOnProcess(process, oldDoc, newDoc, d).find((i) => i.elementId === 'setuju')!;
  const next = applyDeadlineUpdate(process, impact)!;
  const timer = next.elements.find((e) => e.type === 'boundaryTimerEvent' && e.attachedToRef === 'setuju')!;
  assert.equal(timer.timerDuration, 'P3D');
  const lines = next.sopNarrative!.split('\n').filter((l) => l.startsWith('Batas waktu: Langkah "Menyetujui permohonan cuti"'));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /3 hari kerja \(Pasal 5/);
  assert.equal(impactOnProcess(next, oldDoc, newDoc, d).find((i) => i.elementId === 'setuju'), undefined, 'already up to date');
});
