import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeApprovals, applySla, approvalSummary, formatMinutes, isoToMinutes, slaLine } from '../lib/validation/approvals';
import { findSlaInReferences } from '../lib/references/sla';
import { traceProcess } from '../lib/ai/trace';
import { analyzeProcess } from '../lib/validation/quality';
import type { SOPProcessExtraction } from '../lib/types/process';
import { lintBpmnXml } from '../lib/bpmn/lint';
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';

const sop =
  'SOP Pengajuan Cuti\n1. Pegawai mengajukan permohonan cuti.\n2. Kepala Subbagian Umum memeriksa sisa cuti paling lama 1 hari kerja.\n3. Jika cukup, Kepala Bagian menyetujui permohonan; jika tidak, dikembalikan ke Pegawai.\n4. Sekretaris Daerah menandatangani surat izin cuti.';

const cuti = (): SOPProcessExtraction =>
  ({
    processName: 'Pengajuan Cuti',
    sopNarrative: sop,
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permohonan diterima', actor: 'Pegawai' },
      { id: 'T1', type: 'userTask', name: 'Ajukan permohonan cuti', actor: 'Pegawai', sourceText: 'Pegawai mengajukan permohonan cuti.' },
      { id: 'T2', type: 'userTask', name: 'Periksa sisa cuti', actor: 'Kepala Subbagian Umum', slaDuration: '1 hari kerja', sourceText: 'Kepala Subbagian Umum memeriksa sisa cuti paling lama 1 hari kerja.' },
      { id: 'G1', type: 'exclusiveGateway', name: 'Sisa cuti cukup?' },
      { id: 'T3', type: 'userTask', name: 'Setujui permohonan', actor: 'Kepala Bagian', sourceText: 'Jika cukup, Kepala Bagian menyetujui permohonan; jika tidak, dikembalikan ke Pegawai.' },
      { id: 'T4', type: 'userTask', name: 'Tandatangani surat izin cuti', actor: 'Sekretaris Daerah', sourceText: 'Sekretaris Daerah menandatangani surat izin cuti.' },
      { id: 'E', type: 'endEvent', name: 'Surat izin diterbitkan', actor: 'Sekretaris Daerah' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'T2' },
      { id: 'f3', sourceRef: 'T2', targetRef: 'G1' },
      { id: 'f4', sourceRef: 'G1', targetRef: 'T3', condition: 'Cukup' },
      { id: 'f5', sourceRef: 'G1', targetRef: 'T1', condition: 'Tidak cukup' },
      { id: 'f6', sourceRef: 'T3', targetRef: 'T4' },
      { id: 'f7', sourceRef: 'T4', targetRef: 'E' },
    ],
  }) as unknown as SOPProcessExtraction;

test('approvals: layers, positions, missing SLA and maximum duration (revision loop ignored)', () => {
  const a = analyzeApprovals(cuti());
  assert.deepEqual(a.approvals.map((s) => s.id), ['T2', 'T3', 'T4'], 'decision before a gateway, approve and sign');
  assert.deepEqual(a.layerPath.map((s) => s.id), ['T2', 'T3', 'T4']);
  assert.deepEqual(a.layerActors, ['Kepala Subbagian Umum', 'Kepala Bagian', 'Sekretaris Daerah']);
  assert.deepEqual(a.withoutSla.map((s) => s.id), ['T3', 'T4']);
  assert.equal(a.maxMinutes, 24 * 60);
  assert.equal(a.maxPathUnknown, 3, 'T1, T3, T4 have no deadline');
  assert.deepEqual(a.otherWithoutSla.map((s) => s.id), ['T1']);
  assert.equal(approvalSummary(a), '3 lapis persetujuan (3 jabatan), 2 dari 3 persetujuan tanpa SLA, waktu maksimum minimal 1 hari');
});

test('approvals: durations', () => {
  assert.equal(isoToMinutes('P1D'), 1440);
  assert.equal(isoToMinutes('PT30M'), 30);
  assert.equal(isoToMinutes('P1DT4H'), 1680);
  assert.equal(isoToMinutes('2 hari'), null);
  assert.equal(formatMinutes(1680), '1 hari 4 jam');
  assert.equal(formatMinutes(90), '1 jam 30 menit');
});

test('applying an SLA adds a reminder timer, stays valid and traceable, and fills the total', async () => {
  const line = slaLine({ name: 'Setujui permohonan', actor: 'Kepala Bagian' }, '2 hari kerja', { locator: 'Pasal 4', title: 'Peraturan X Nomor 7 Tahun 2024' });
  assert.equal(line, 'Batas waktu: Langkah "Setujui permohonan" oleh Kepala Bagian paling lama 2 hari kerja (Pasal 4 Peraturan X Nomor 7 Tahun 2024).');
  let p = applySla(cuti(), 'T3', '2 hari kerja', line)!;
  const timer = p.elements.find((e) => e.type === 'boundaryTimerEvent')!;
  assert.equal(timer.attachedToRef, 'T3');
  assert.equal(timer.interrupting, false, 'the approval keeps waiting; only a reminder is sent');
  assert.equal(timer.timerDuration, 'P2D');
  assert.ok(p.sopNarrative!.endsWith(line));
  const trace = traceProcess(p, p.sopNarrative);
  const lineSentence = trace.sentences.find((x) => x.text === line)!;
  assert.ok(lineSentence.elementIds.includes(timer.id), 'the new SOP line is traced to the timer');
  assert.deepEqual(trace.inferredElementIds.filter((id) => !cuti().elements.some((e) => e.id === id)), [], 'reminder steps are not AI assumptions');
  assert.equal(trace.coverage.covered, traceProcess(cuti(), sop).coverage.covered + 1);
  assert.equal(analyzeProcess(p).issues.filter((i) => i.severity === 'error').length, 0);
  for (const isSwimlane of [true, false]) {
    const lint = await lintBpmnXml(generateBpmnXml(p, { isSwimlane }));
    assert.equal(lint.errors, 0, JSON.stringify(lint.issues.slice(0, 3)));
  }

  p = applySla(p, 'T4', '1 hari', slaLine({ name: 'Tandatangani surat izin cuti', actor: 'Sekretaris Daerah' }, '1 hari'))!;
  const a = analyzeApprovals(p);
  assert.equal(a.withoutSla.length, 0);
  assert.equal(a.maxMinutes, 4 * 1440);
  assert.equal(a.maxPathUnknown, 1, 'only the submission step has no deadline');
  // Setting it again only changes the existing timer.
  const again = applySla(p, 'T3', '3 hari', 'Batas waktu: diubah.')!;
  assert.equal(again.elements.filter((e) => e.type === 'boundaryTimerEvent').length, 2);
  assert.equal(again.elements.find((e) => e.attachedToRef === 'T3')!.timerDuration, 'P3D');
  assert.equal(applySla(cuti(), 'T3', 'secepatnya', line), null);
});

test('SLA from the reference library: the deadline must belong to that position and action', () => {
  const perseda = {
    id: 'ref1',
    title: 'Perseda cuti',
    text: 'Peraturan Sekretaris Daerah Nomor 7 Tahun 2024 tentang Tata Cara Cuti Pegawai\n\nPasal 4\nKepala Subbagian Umum memeriksa sisa cuti paling lama 1 (satu) hari kerja. Persetujuan cuti diberikan oleh Kepala Bagian.\n\nPasal 5\nSekretaris Daerah menandatangani surat izin cuti paling lambat 2 (dua) hari kerja setelah disetujui.',
  };
  const s = findSlaInReferences({ id: 'T4', name: 'Tandatangani surat izin cuti', actor: 'Sekretaris Daerah' }, [perseda])!;
  assert.equal(s.duration, '2 hari kerja');
  assert.equal(s.iso, 'P2D');
  assert.equal(s.locator, 'Pasal 5');
  assert.equal(s.source, 'Peraturan Sekretaris Daerah Nomor 7 Tahun 2024 tentang Tata Cara Cuti Pegawai');
  assert.match(s.quote, /^Sekretaris Daerah menandatangani/);
  // Advance notice ("... sebelum tanggal cuti") is not a processing deadline.
  const notice = { id: 'ref2', title: 'x', text: 'Pasal 3\nPegawai mengajukan permohonan cuti paling lambat 3 (tiga) hari kerja sebelum tanggal cuti.' };
  assert.equal(findSlaInReferences({ id: 'T1', name: 'Ajukan permohonan cuti', actor: 'Pegawai' }, [notice]), null);
  // Words from another position's article ("... setelah disetujui") do not make it this approver's deadline.
  assert.equal(findSlaInReferences({ id: 'T5', name: 'Setujui permohonan cuti', actor: 'Kepala Bagian' }, [perseda]), null);
  // Kepala Bagian has no deadline in the regulation; the Kepala Subbagian deadline is not borrowed.
  assert.equal(findSlaInReferences({ id: 'T3', name: 'Setujui permohonan', actor: 'Kepala Bagian' }, [perseda]), null);
});

test('SLA from a regulation belongs to the subject of the article, not to a position it mentions', () => {
  const doc = {
    id: 'r',
    title: 'x',
    text: 'PERATURAN BUPATI KABUPATEN CONTOH\nNOMOR 12 TAHUN 2025\nTENTANG\nTATA CARA CUTI\n\nPasal 7\nPetugas Kepegawaian mencatat cuti dan mengirimkan surat izin cuti kepada Pegawai paling lama 1 (satu) hari kerja.',
  };
  assert.equal(findSlaInReferences({ id: 'P', name: 'Terima surat izin cuti', actor: 'Pegawai' }, [doc]), null);
  const s = findSlaInReferences({ id: 'K', name: 'Catat cuti', actor: 'Petugas Kepegawaian' }, [doc])!;
  assert.equal(s.locator, 'Pasal 7');
  assert.match(s.quote, /^Petugas Kepegawaian mencatat/);
});
