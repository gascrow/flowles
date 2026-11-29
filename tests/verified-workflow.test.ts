import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';
import { lintBpmnXml } from '../lib/bpmn/lint';
import { prepareProcess } from '../lib/bpmn/executable';
import { inferFormFields, splitList } from '../lib/bpmn/formFields';
import { buildScenarios, coverage, decisionBranches, flowNodes } from '../lib/engine/paths';
import { deployReadiness } from '../lib/validation/deployReady';
import { analyzeLog, deadlinesFromXml, isoToMs, parseEventLogCsv, simulatedLog } from '../lib/engine/monitor';
import type { SOPProcessExtraction } from '../lib/types/process';

const cuti: SOPProcessExtraction = {
  processName: 'Pengajuan Cuti Karyawan',
  elements: [
    { id: 'start', type: 'startEvent', name: 'Pengajuan dimulai', actor: 'Karyawan' },
    { id: 'isi', type: 'userTask', name: 'Mengisi form cuti', actor: 'Karyawan', sourceText: 'Karyawan mengisi form pengajuan cuti berisi jenis cuti, tanggal mulai, tanggal selesai, dan alasan.' },
    { id: 'tinjau', type: 'userTask', name: 'Meninjau pengajuan', actor: 'Atasan Langsung', sourceText: 'Atasan Langsung memeriksa pengajuan tersebut.' },
    { id: 'gw1', type: 'exclusiveGateway', name: 'Pengajuan disetujui?' },
    { id: 'verif', type: 'userTask', name: 'Memverifikasi kuota cuti', actor: 'HRD', sourceText: 'HRD memverifikasi sisa kuota cuti karyawan.' },
    { id: 'gw2', type: 'exclusiveGateway', name: 'Kuota cukup?' },
    { id: 'catat', type: 'userTask', name: 'Mencatat cuti', actor: 'HRD', sourceText: 'HRD mencatat cuti ke data kehadiran dan melampirkan surat izin cuti.' },
    { id: 'tolak', type: 'endEvent', name: 'Cuti ditolak' },
    { id: 'setuju', type: 'endEvent', name: 'Cuti disetujui' },
    { id: 'sla', type: 'boundaryTimerEvent', name: 'Batas tinjau', attachedToRef: 'tinjau', timerDuration: '2 hari' },
    { id: 'ingat', type: 'userTask', name: 'Mengingatkan atasan', actor: 'HRD' },
    { id: 'diingatkan', type: 'endEvent', name: 'Atasan diingatkan' },
  ],
  flows: [
    { id: 'f1', sourceRef: 'start', targetRef: 'isi' },
    { id: 'f2', sourceRef: 'isi', targetRef: 'tinjau' },
    { id: 'f3', sourceRef: 'tinjau', targetRef: 'gw1' },
    { id: 'f4', sourceRef: 'gw1', targetRef: 'tolak', condition: 'Ditolak' },
    { id: 'f5', sourceRef: 'gw1', targetRef: 'verif', condition: 'Disetujui' },
    { id: 'f6', sourceRef: 'verif', targetRef: 'gw2' },
    { id: 'f7', sourceRef: 'gw2', targetRef: 'isi', condition: 'Tidak cukup' },
    { id: 'f8', sourceRef: 'gw2', targetRef: 'catat', condition: 'Cukup' },
    { id: 'f9', sourceRef: 'catat', targetRef: 'setuju' },
    { id: 'f10', sourceRef: 'sla', targetRef: 'ingat' },
    { id: 'f11', sourceRef: 'ingat', targetRef: 'diingatkan' },
  ],
  lanes: [],
};

test('form fields come from the SOP sentence, typed, without AI', () => {
  const f = inferFormFields('Karyawan mengisi form pengajuan cuti berisi jenis cuti, tanggal mulai, tanggal selesai, dan alasan.');
  assert.deepEqual(f.map((x) => [x.label, x.type]), [['Jenis cuti', 'string'], ['Tanggal mulai', 'date'], ['Tanggal selesai', 'date'], ['Alasan', 'string']]);
  const a = inferFormFields('Pemohon melampirkan scan KTP dan surat pengantar RT kepada petugas.');
  assert.deepEqual(a.map((x) => [x.label, x.type]), [['Scan KTP', 'file'], ['Surat pengantar RT', 'file']]);
  assert.deepEqual(inferFormFields('Atasan memeriksa pengajuan.'), []);
  assert.deepEqual(splitList('nama, NIP serta jabatan pemohon'), ['nama', 'NIP', 'jabatan pemohon']);
});

test('the generated diagram carries the task forms and still passes bpmnlint', async () => {
  const p = prepareProcess(cuti);
  const isi = p.elements.find((e) => e.id === 'isi')!;
  assert.deepEqual(isi.formFields!.map((f) => f.id), ['jenisCuti', 'tanggalMulai', 'tanggalSelesai', 'alasan']);
  const tinjau = p.elements.find((e) => e.id === 'tinjau')!;
  assert.ok(tinjau.formFields!.some((f) => f.type === 'enum'), 'the decision field stays');
  const xml = generateBpmnXml(cuti, { isSwimlane: true });
  assert.match(xml, /camunda:formField id="tanggalMulai" label="Tanggal mulai" type="date"/);
  const lint = await lintBpmnXml(xml);
  assert.deepEqual(lint.issues.map((i) => i.rule), []);
});

test('deploy readiness: nothing left to set by hand on a generated diagram', () => {
  const xml = generateBpmnXml(cuti, { isSwimlane: true });
  const r = deployReadiness(xml);
  assert.equal(r.manualSteps, 0, JSON.stringify(r.items.filter((i) => i.missing.length)));
  assert.equal(r.items.find((i) => i.key === 'deadline')!.missing.length, 4, 'deadlines are only recommended');
  const bare = '<bpmn:process id="P" isExecutable="true"><bpmn:userTask id="T1" name="Tugas" /></bpmn:process>';
  const b = deployReadiness(bare);
  assert.equal(b.manualSteps, 2);
});

test('all-paths scenarios cover every answer of every decision', () => {
  const xml = generateBpmnXml(cuti, { isSwimlane: false });
  const branches = decisionBranches(xml);
  assert.equal(branches.length, 4);
  const { scenarios, sampled } = buildScenarios(xml);
  assert.equal(sampled, false);
  const answers = new Set(scenarios.flatMap((s) => s.labels.map((l) => `${l.question}=${l.answer}`)));
  const timer = scenarios.find((s) => s.fireTimer);
  assert.ok(timer, 'a deadline scenario for the review timer');
  assert.match(timer!.labels[0].question, /Batas waktu "Meninjau pengajuan"/);
  for (const l of ['Pengajuan disetujui?=Disetujui', 'Pengajuan disetujui?=Ditolak', 'Kuota cukup?=Cukup', 'Kuota cukup?=Tidak cukup']) assert.ok(answers.has(l), l);
});

test('coverage marks unreached branches, ends and steps', () => {
  const xml = generateBpmnXml(cuti, { isSwimlane: false });
  const ids = flowNodes(xml).map((n) => n.id);
  const gw1 = ids.find((i) => /gw1/.test(i))!;
  const tolak = ids.find((i) => /tolak/.test(i))!;
  const start = ids.find((i) => /start/i.test(i))!;
  const report = coverage(xml, [{ visited: [start, gw1, tolak] }], [], false);
  assert.equal(report.totals.endEventsReached, 1);
  assert.equal(report.totals.branchesCovered, 1);
  assert.ok(report.unreached.some((n) => /catat/.test(n.id)));
});

test('monitor: deadlines from timers, CSV log, breaches and recommendations', () => {
  assert.equal(isoToMs('P2D'), 2 * 86400000);
  assert.equal(isoToMs('PT4H'), 4 * 3600000);
  const xml = generateBpmnXml(cuti, { isSwimlane: false });
  const deadlines = deadlinesFromXml(xml);
  assert.equal(Array.from(deadlines.values())[0].ms, 2 * 86400000);

  const lines = ['no_permohonan;langkah;mulai;selesai'];
  for (let c = 1; c <= 6; c++) {
    lines.push(`C${c};Mengisi form cuti;0${c}/11/2026 08:00;0${c}/11/2026 09:00`);
    lines.push(`C${c};Meninjau pengajuan;0${c}/11/2026 09:00;0${c + 3}/11/2026 09:00`); // 3 days > 2 days
    lines.push(`C${c};Memverifikasi kuota cuti;0${c + 3}/11/2026 09:00;0${c + 3}/11/2026 10:00`);
    if (c <= 2) lines.push(`C${c};Memverifikasi kuota cuti;0${c + 3}/11/2026 11:00;0${c + 3}/11/2026 12:00`);
  }
  const parsed = parseEventLogCsv(lines.join('\n'));
  assert.equal(parsed.error, undefined);
  const report = analyzeLog(parsed.rows, xml);
  const tinjau = report.steps.find((s) => s.name === 'Meninjau pengajuan')!;
  assert.equal(tinjau.breachRate, 1);
  assert.equal(report.casesWithBreach, 6);
  const kinds = report.recommendations.map((r) => r.kind);
  assert.ok(kinds.includes('breach'));
  assert.ok(kinds.includes('rework'), 'verification repeated in 2 of 6 cases');
  assert.ok(kinds.includes('bottleneck'));
  assert.ok(report.recommendations.every((r) => r.instruction.includes('id ')));
});

test('simulated log is deterministic and produces at least one late step', () => {
  const xml = generateBpmnXml(cuti, { isSwimlane: false });
  const a = simulatedLog(xml);
  assert.deepEqual(a, simulatedLog(xml));
  assert.ok(analyzeLog(a, xml).steps.some((s) => s.breaches > 0));
});
