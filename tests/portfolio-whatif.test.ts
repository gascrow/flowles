import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitSopBook } from '../lib/sop/splitBook';
import { analyzePortfolio, roleGuideMarkdown, similarSteps } from '../lib/portfolio/portfolio';
import { simulateWhatIf } from '../lib/engine/whatif';
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';
import type { EventRow } from '../lib/engine/monitor';
import type { SOPProcessExtraction } from '../lib/types/process';

const root = join(__dirname, '..', '..');

test('a SOP book splits into its procedures by "Nama SOP" headers; the foreword is dropped', () => {
  const s = splitSopBook(readFileSync(join(root, 'docs/demo/buku-sop-contoh.txt'), 'utf8'));
  assert.deepEqual(s.map((x) => x.title), ['Pengajuan Cuti Tahunan Pegawai', 'Penerbitan Surat Keterangan Kepegawaian', 'Pengadaan Alat Tulis Kantor']);
  assert.ok(s.every((x) => x.words >= 30));
  assert.ok(!s[0].text.includes('KATA PENGANTAR'));
});

test('procedure headings split too; one procedure stays one SOP', () => {
  const body = (n: string) => `Petugas ${n} menerima berkas dan memeriksa kelengkapan berkas permohonan. Kepala Seksi menyetujui permohonan paling lama dua hari kerja setelah berkas lengkap diterima. Petugas mencatat hasil dan mengirimkan pemberitahuan kepada pemohon melalui aplikasi.`;
  const text = `Prosedur 1: Pendaftaran Izin\n${body('A')}\n\nProsedur 2: Perpanjangan Izin\n${body('B')}\n`;
  assert.deepEqual(splitSopBook(text).map((x) => x.title), ['Pendaftaran Izin', 'Perpanjangan Izin']);
  assert.equal(splitSopBook(body('C')).length, 1);
  assert.equal(splitSopBook('Prosedur ini berlaku untuk semua pegawai.\n' + body('D')).length, 1, 'a sentence is not a heading');
});

const proc = (name: string, steps: Array<[string, string, string?]>): SOPProcessExtraction => {
  const elements: SOPProcessExtraction['elements'] = [{ id: 's', type: 'startEvent', name: 'Mulai', actor: steps[0][1] }];
  const flows: SOPProcessExtraction['flows'] = [];
  let prev = 's';
  steps.forEach(([n, actor, sla], i) => {
    const id = `t${i}`;
    elements.push({ id, type: 'userTask', name: n, actor, slaDuration: sla });
    flows.push({ id: `f${i}`, sourceRef: prev, targetRef: id });
    prev = id;
  });
  elements.push({ id: 'e', type: 'endEvent', name: 'Selesai' });
  flows.push({ id: 'fe', sourceRef: prev, targetRef: 'e' });
  return { processName: name, elements, flows };
};

test('portfolio: conflicting deadlines, workload and similar steps across SOPs', () => {
  assert.ok(similarSteps('Memeriksa kelengkapan berkas', 'Periksa kelengkapan berkas permohonan'));
  assert.ok(!similarSteps('Memeriksa kelengkapan berkas', 'Menandatangani surat izin'));
  const p = analyzePortfolio([
    { id: 'a', title: 'SOP Cuti', process: proc('Cuti', [['Mengajukan permohonan cuti', 'Pegawai'], ['Memeriksa kelengkapan berkas', 'Kasubbag Umum', '1 hari'], ['Menyetujui permohonan', 'Kepala Bagian', '2 hari']]) },
    { id: 'b', title: 'SOP Izin', process: proc('Izin', [['Mengajukan permohonan izin', 'Pegawai'], ['Periksa kelengkapan berkas permohonan', 'Kasubbag Umum', '3 hari'], ['Menyetujui permohonan', 'Kepala Bagian', '2 hari']]) },
  ]);
  assert.equal(p.sops, 2);
  assert.equal(p.conflicts.length, 1);
  assert.equal(p.conflicts[0].actor, 'Kasubbag Umum');
  assert.deepEqual(p.conflicts[0].entries.map((e) => e.sla), ['P1D', 'P3D']);
  const kabag = p.workload.find((w) => w.actor === 'Kepala Bagian')!;
  assert.equal(kabag.sops, 2);
  assert.equal(kabag.deadlineMinutes, 4 * 1440);
  assert.ok(p.similar.some((g) => g.actor === 'Kepala Bagian' && g.sops.length === 2));
  const guide = roleGuideMarkdown('Kasubbag Umum', p.steps);
  assert.match(guide, /# Panduan jabatan: Kasubbag Umum/);
  assert.match(guide, /## SOP Cuti/);
  assert.match(guide, /Batas waktu: 1 hari/);
  assert.match(guide, /Diteruskan ke: Menyetujui permohonan \(Kepala Bagian\)/);
});

test('what-if: capping a late step at its deadline shortens cases and removes lateness', () => {
  const p = proc('Cuti', [['Mengajukan permohonan cuti', 'Pegawai'], ['Menyetujui permohonan', 'Kepala Bagian']]);
  p.elements.push({ id: 'tm', type: 'boundaryTimerEvent', name: 'Batas', attachedToRef: 't1', timerDuration: 'P1D' });
  p.elements.push({ id: 'ee', type: 'endEvent', name: 'Pengingat terkirim' });
  p.flows.push({ id: 'fx', sourceRef: 'tm', targetRef: 'ee' });
  const xml = generateBpmnXml(p, { isSwimlane: false });
  const H = 3600000;
  const rows: EventRow[] = [];
  for (let c = 0; c < 10; c++) {
    const t0 = c * 100 * H;
    rows.push({ caseId: `C${c}`, activity: 'Mengajukan permohonan cuti', start: t0, end: t0 + 2 * H });
    rows.push({ caseId: `C${c}`, activity: 'Menyetujui permohonan', start: t0 + 2 * H, end: t0 + 2 * H + (c < 6 ? 48 : 12) * H });
  }
  const stepId = generateBpmnXml(p).match(/userTask id="([^"]*t1[^"]*)"/)?.[1] || 't1';
  const r = simulateWhatIf(rows, xml, { kind: 'capAtSla', step: stepId });
  assert.equal(r.cases, 10);
  assert.equal(r.before.lateShare, 0.6);
  assert.equal(r.after.lateShare, 0);
  assert.ok(r.after.avgCycleMs < r.before.avgCycleMs);
  assert.ok(r.afterRange[0] <= r.after.avgCycleMs && r.after.avgCycleMs <= r.afterRange[1]);
  const faster = simulateWhatIf(rows, xml, { kind: 'faster', step: stepId, percent: 0.5 });
  assert.ok(faster.after.avgCycleMs < faster.before.avgCycleMs);
});
