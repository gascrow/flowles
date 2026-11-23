import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocument, retrieveSources, sourcesBlock, verifyCitations } from '../lib/references/retrieve';
import { PipelineLog, logLint, logPreparation, logQuality, logRepairRounds } from '../lib/ai/pipelineLog';
import { buildAssistantPrompt } from '../lib/ai/assistant';
import { buildExtractionPrompt } from '../lib/ai/prompt';
import { prepareProcess } from '../lib/bpmn/executable';
import type { SOPProcessExtraction } from '../lib/types/process';

const PERBUP = {
  id: 'doc-perbup-12',
  title: 'Perbup 12/2023 Pelayanan Perizinan',
  text: `BAB I KETENTUAN UMUM

Pasal 1
Dalam peraturan ini yang dimaksud dengan Dinas adalah Dinas Penanaman Modal dan PTSP.

BAB II PELAYANAN

Pasal 5
Kepala Seksi Perizinan melakukan verifikasi teknis paling lama 2 (dua) hari kerja sejak berkas dinyatakan lengkap.

Pasal 6
Surat izin ditandatangani secara elektronik oleh Kepala Dinas paling lama 1 (satu) hari kerja.`,
};
const JABATAN = {
  id: 'doc-jabatan-01',
  title: 'Daftar Jabatan Dinas',
  text: `Daftar jabatan struktural
Kepala Dinas; Sekretaris; Kepala Bidang Perizinan; Kepala Seksi Perizinan; Petugas Front Office.`,
};

test('references: documents are split into sections with their heading as locator', () => {
  const chunks = chunkDocument(PERBUP);
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.some((c) => c.locator === 'Pasal 5' && /verifikasi teknis/.test(c.text)));
  assert.ok(chunks.some((c) => c.locator === 'Pasal 6' && /ditandatangani/.test(c.text)));
});

test('references: the most relevant section comes first, affix-aware; unrelated questions find nothing', () => {
  const hits = retrieveSources('Berapa lama verifikasi teknis oleh kepala seksi?', [PERBUP, JABATAN], 3);
  assert.equal(hits[0].id, 'R1');
  assert.equal(hits[0].locator, 'Pasal 5');
  // "menandatangani" in the question matches "ditandatangani" in the regulation.
  assert.equal(retrieveSources('siapa yang menandatangani surat izin', [PERBUP])[0].locator, 'Pasal 6');
  assert.deepEqual(retrieveSources('resep rendang padang', [PERBUP, JABATAN]), []);
  // A different process that only shares one common word is not "relevant".
  const meetingRoom =
    '1. Pegawai mengajukan peminjaman ruang rapat melalui formulir daring. 2. Petugas Umum memeriksa jadwal ruang rapat. 3. Petugas Umum menyiapkan ruang rapat sebelum acara.';
  assert.deepEqual(retrieveSources(meetingRoom, [PERBUP, JABATAN]), []);
  assert.match(sourcesBlock(hits), /^\[R1\] Perbup 12\/2023 Pelayanan Perizinan — Pasal 5/);
});

test('references: only citations of provided sources are kept', () => {
  const sources = retrieveSources('verifikasi teknis kepala seksi', [PERBUP], 2);
  const { reply, cited } = verifyCitations('Verifikasi teknis paling lama 2 hari kerja [R1]. Menurut aturan lain 5 hari [R9].', sources);
  assert.equal(reply, 'Verifikasi teknis paling lama 2 hari kerja [R1]. Menurut aturan lain 5 hari.');
  assert.deepEqual(cited.map((c) => c.id), ['R1']);
  assert.deepEqual(verifyCitations('Tanpa sumber.', sources).cited, []);
});

test('references: sources go into the assistant and extraction prompts with their rules', () => {
  const block = sourcesBlock(retrieveSources('verifikasi teknis', [PERBUP], 1));
  const assistant = buildAssistantPrompt({ turns: [{ sender: 'user', content: 'Berapa lama verifikasi?' }], sources: block });
  assert.match(assistant, /SUMBER REFERENSI PENGGUNA/);
  assert.match(assistant, /Hanya pakai penanda yang ada/);
  const extraction = buildExtractionPrompt('1. Petugas memeriksa berkas.', 'pemerintah', undefined, block);
  assert.match(extraction, /DOKUMEN REFERENSI PENGGUNA/);
  assert.match(extraction, /JANGAN menambah langkah/);
  assert.doesNotMatch(buildExtractionPrompt('1. Petugas memeriksa berkas.'), /DOKUMEN REFERENSI PENGGUNA/);
});

test('process log: model events, repair rounds, preparation, quality and lint become log lines', () => {
  const log = new PipelineLog();
  log.onLlmEvent({ kind: 'busy', model: 'm1', detail: '503' });
  log.onLlmEvent({ kind: 'answer', model: 'm1', ms: 4100 });
  logRepairRounds(log, [
    { round: 0, kind: 'extract', issues: [{ rule: 'xor-gateway-has-condition', severity: 'error', message: '' }], score: 91, accepted: true },
    { round: 1, kind: 'repair', issues: [], score: 100, accepted: true },
  ]);
  const raw = {
    processName: 'Izin',
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permohonan diterima' },
      { id: 'T1', type: 'userTask', name: 'Periksa berkas', actor: 'Petugas' },
      { id: 'G', type: 'exclusiveGateway', name: 'Berkas lengkap?' },
      { id: 'T2', type: 'userTask', name: 'Terbitkan izin', actor: 'Kepala Dinas' },
      { id: 'E1', type: 'endEvent', name: 'Izin terbit' },
      { id: 'E2', type: 'endEvent', name: 'Berkas dikembalikan' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'G' },
      { id: 'f3', sourceRef: 'G', targetRef: 'T2', condition: 'Lengkap' },
      { id: 'f4', sourceRef: 'G', targetRef: 'E2', condition: 'Tidak lengkap' },
      { id: 'f5', sourceRef: 'T2', targetRef: 'E1' },
    ],
  } as unknown as SOPProcessExtraction;
  logPreparation(log, raw, prepareProcess(raw));
  logQuality(log, { score: 100, errors: 0, warnings: 0, infos: 0, issues: [], coverage: { steps: 4, covered: 4, percent: 100 } });
  logLint(log, { errors: 0, warnings: 0, issues: [], parseWarnings: [] });

  const lines = log.events.map((e) => `${e.stage}|${e.level}|${e.message}`);
  assert.match(lines[0], /^model\|warn\|m1 sibuk/);
  assert.match(lines[1], /^model\|ok\|m1 menjawab dalam 4\.1 s/);
  assert.ok(lines.some((l) => /^kualitas\|warn\|skor bpmn\.id 91 · 1 temuan untuk AI: xor-gateway-has-condition/.test(l)));
  assert.ok(lines.some((l) => /^perbaikan\|ok\|putaran 1: skor 100 · tidak ada temuan untuk AI · diterima/.test(l)));
  assert.ok(lines.some((l) => /^executable\|ok\|1 default flow, 1 ekspresi kondisi JUEL/.test(l)));
  assert.ok(lines.some((l) => /^kualitas\|ok\|skor akhir 100\/100 · 0 galat, 0 peringatan · cakupan SOP 4\/4/.test(l)));
  assert.ok(lines.some((l) => /^bpmnlint\|ok\|0 galat, 0 peringatan/.test(l)));
  assert.ok(log.events.every((e) => typeof e.at === 'number'));
});
