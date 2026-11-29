import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitSopBook } from '../lib/sop/splitBook';
import { analyzePortfolio, roleGuideMarkdown, similarSteps } from '../lib/portfolio/portfolio';
import { simulateWhatIf } from '../lib/engine/whatif';
import { harmonizeSla } from '../lib/validation/approvals';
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

test('a regional SOP book splits at its cover headers, not at the page header on every page', () => {
  const steps = 'Pegawai mengajukan surat permohonan kepada atasan langsung. Kasubbag Umum dan Kepegawaian memeriksa berkas dan menyampaikan kepada Kadis melalui Sekdis. Kadis menandatangani surat dan mengembalikannya untuk diarsipkan sebagai dokumen.';
  const sop = (title: string[]) => [
    'Standar Operasional Prosedur (SOP)',
    '',
    'STANDAR OPERASIONAL PROSEDUR (SOP)',
    'DINAS TANAMAN PANGAN,',
    title[0],
    'HORTIKULTURA DAN',
    ...title.slice(1),
    'PETERNAKAN PROVINSI JAMBI',
    'NOMOR DOKUMEN NOMOR REVISI HALAMAN',
    '| SEKRETARIAT | KEPALA DINAS |',
    `| PROSEDUR | ${steps} |`,
    '',
    'Standar Operasional Prosedur (SOP)',
    '',
    `ALUR ${title.join(' ')}`,
    steps,
    '',
    'Standar Operasional Prosedur (SOP)',
    '',
    `FLOW CHART ${title.join(' ')}`,
    `| 1 | ${steps} |`,
  ].join('\n');
  const book = [sop(['PENGAJUAN CUTI']), sop(['PEMAKAIAN MOBIL DINAS UNTUK', 'KEPERLUAN DINAS LUAR DAERAH']), sop(['PENYUSUNAN LAPORAN 6 JANUARI', '(HUT PROVINSI JAMBI)']), sop(['IZIN CEPAT PULANG'])].join('\n\n');
  const s = splitSopBook(book);
  assert.deepEqual(s.map((x) => x.title), [
    'PENGAJUAN CUTI',
    'PEMAKAIAN MOBIL DINAS UNTUK KEPERLUAN DINAS LUAR DAERAH',
    'PENYUSUNAN LAPORAN 6 JANUARI (HUT)',
    'IZIN CEPAT PULANG',
  ]);
  assert.ok(s.every((x) => /ALUR[\s\S]*FLOW CHART/.test(x.text)), 'the flow pages stay with their procedure');
});

test('a page header or a heading repeated on every page is not a procedure', () => {
  const body = 'Petugas menerima berkas dan memeriksa kelengkapan berkas permohonan. Kepala Seksi menyetujui permohonan paling lama dua hari kerja setelah berkas lengkap diterima oleh petugas loket.';
  const pages = ['SOP Pengajuan Cuti', body, 'Standar Operasional Prosedur (SOP)', body, 'SOP Pengajuan Cuti', body, 'SOP Mutasi Pegawai', body, 'SOP Mutasi Pegawai', body];
  assert.deepEqual(splitSopBook(pages.join('\n\n')).map((x) => x.title), ['Pengajuan Cuti', 'Mutasi Pegawai']);
});

test('other SOP book formats split too: table header rows, numbered or capital titles, chapters', () => {
  const body = 'Petugas menerima berkas permohonan dan memeriksa kelengkapan dokumen persyaratan. Kepala Seksi memverifikasi berkas dan memberikan persetujuan paling lama dua hari kerja. Petugas mencatat hasil verifikasi dan menyampaikan pemberitahuan kepada pemohon.';
  const steps = '1. Petugas menerima berkas permohonan.\n2. Kepala Seksi memeriksa kelengkapan berkas.';
  const book = (heads: string[]) => 'KATA PENGANTAR\nBuku ini disusun sebagai pedoman.\n\n' + heads.map((h) => `${h}\n${body}\n${steps}\nURAIAN PROSEDUR\nTUJUAN\n${body}\n`).join('\n');
  const want = ['Pengajuan Cuti', 'Mutasi Pegawai'];
  const titles = (heads: string[]) => splitSopBook(book(heads)).map((x) => x.title.toLowerCase());
  const lower = want.map((t) => t.toLowerCase());
  assert.deepEqual(titles(['| Nomor SOP | 800/01 |\n| Nama SOP | Pengajuan Cuti |', '| Nomor SOP | 800/02 |\n| Nama SOP | : | Mutasi Pegawai |']), lower);
  assert.deepEqual(titles(['Nama SOP\nPengajuan Cuti', 'Nama SOP\nMutasi Pegawai']), lower);
  assert.deepEqual(titles(['1. PENGAJUAN CUTI', '2. MUTASI PEGAWAI']), lower);
  assert.deepEqual(titles(['PENGAJUAN CUTI', 'MUTASI PEGAWAI']), lower);
  assert.deepEqual(titles(['BAB I PENGAJUAN CUTI', 'BAB II\nMUTASI PEGAWAI']), lower);
  // The PermenPAN-RB header starts at "Nomor SOP", so it stays with its own procedure.
  assert.match(splitSopBook(book(['| Nomor SOP | 800/01 |\n| Nama SOP | Pengajuan Cuti |', '| Nomor SOP | 800/02 |\n| Nama SOP | Mutasi Pegawai |']))[1].text, /^\| Nomor SOP \| 800\/02/);
  // One SOP with its own numbered steps and capital section labels stays one SOP.
  assert.equal(splitSopBook(`${body}\n${steps}\nURAIAN PROSEDUR\nTUJUAN\n${body}`).length, 1);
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

test('harmonizing a deadline changes the SLA and its timer, not the diagram shape', () => {
  const base: SOPProcessExtraction = {
    processName: 'Uji',
    sopNarrative: 'Petugas memeriksa berkas.',
    elements: [
      { id: 's', type: 'startEvent', name: 'Mulai' },
      { id: 't', type: 'userTask', name: 'Periksa Berkas', actor: 'Petugas', slaDuration: '1 jam' },
      { id: 'b', type: 'boundaryTimerEvent', name: 'Batas waktu 1 jam terlewati', attachedToRef: 't', timerDuration: 'PT1H' },
      { id: 'e', type: 'endEvent', name: 'Selesai' },
    ],
    flows: [
      { id: 'f1', sourceRef: 's', targetRef: 't' },
      { id: 'f2', sourceRef: 't', targetRef: 'e' },
    ],
  };
  const next = harmonizeSla(base, 't', '2 jam', 'Batas waktu: diseragamkan.')!;
  assert.equal(next.elements.length, base.elements.length);
  assert.equal(next.elements.find((e) => e.id === 't')!.slaDuration, '2 jam');
  assert.equal(next.elements.find((e) => e.id === 'b')!.timerDuration, 'PT2H');
  assert.match(next.sopNarrative!, /diseragamkan/);
  assert.equal(harmonizeSla(base, 't', 'kapan-kapan', 'x'), null);
});
