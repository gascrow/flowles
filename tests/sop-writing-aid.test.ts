import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanSuggestion, currentSection, instantHint, listedActors, nextStepNumber, sopTemplate } from '../lib/sop/writingAid';

test('writing aid: template, sections, listed positions and the next step number', () => {
  const t = sopTemplate('SOP Pengajuan Cuti', 'pemerintah');
  assert.match(t, /^SOP Pengajuan Cuti\n\nTujuan:\n\nPihak yang terlibat:\n- \n\nLangkah-langkah:\n1\. $/);
  assert.equal(currentSection('SOP\n\nTujuan:\n'), 'tujuan');
  assert.equal(currentSection('Tujuan:\nx\n\nPihak yang terlibat:\n- Pegawai\n- '), 'pihak');
  assert.equal(currentSection('Langkah-langkah:\n1. Pegawai mengajukan cuti.\n2. '), 'langkah');
  assert.deepEqual(listedActors('Pihak yang terlibat:\n- Pegawai (pemohon)\n- Kepala Bagian\n\nLangkah-langkah:\n1. x'), ['Pegawai', 'Kepala Bagian']);
  assert.equal(nextStepNumber('Langkah-langkah:\n1. Pegawai mengajukan cuti.\n2. '), 2);
  assert.equal(nextStepNumber('1. Pegawai mengajukan cuti.'), null);
});

test('writing aid: instant hints for purpose and people, none in the middle of a sentence', () => {
  assert.match(instantHint('SOP\n\nTujuan:\n', 'pemerintah')!, /^Memberikan pedoman/);
  assert.equal(instantHint('Pihak yang terlibat:\n- ', 'pemerintah'), 'Pegawai (pemohon)');
  assert.equal(instantHint('Pihak yang terlibat:\n- Pegawai (pemohon)\n- ', 'perusahaan'), 'Atasan langsung (pemeriksa)');
  assert.equal(instantHint('Tujuan:\nMemberikan', 'pemerintah'), null);
  assert.equal(instantHint('Langkah-langkah:\n1. ', 'pemerintah'), null, 'steps come from the AI');
  assert.equal(cleanSuggestion('2. "Kepala Bagian menyetujui\npermohonan."'), 'Kepala Bagian menyetujui permohonan.');
});

test('pattern suggestions follow the usual SOP shape with the listed positions (no AI)', async () => {
  const { patternStepSuggestion, sopTopic } = await import('../lib/sop/writingAid');
  const head = 'SOP Pengajuan Cuti Pegawai\n\nTujuan:\nx\n\nPihak yang terlibat:\n- Pegawai (pemohon)\n- Kepala Subbagian Umum\n- Kepala Bagian\n- Petugas Kepegawaian\n\nLangkah-langkah:\n';
  assert.equal(sopTopic(head), 'cuti pegawai');
  assert.equal(patternStepSuggestion(`${head}1. `, 'pemerintah'), 'Pegawai mengajukan permohonan cuti pegawai beserta dokumen persyaratan.');
  const s2 = `${head}1. Pegawai mengajukan permohonan cuti.\n2. `;
  assert.equal(patternStepSuggestion(s2, 'pemerintah'), 'Kepala Subbagian Umum memeriksa kelengkapan permohonan cuti pegawai paling lama 1 hari kerja.');
  const s3 = `${s2}Kepala Subbagian Umum memeriksa sisa cuti.\n3. `;
  assert.match(patternStepSuggestion(s3, 'pemerintah')!, /^Jika lengkap, Kepala Bagian menyetujui/);
  assert.equal(patternStepSuggestion(`${head}1. Pegawai mengajukan cuti`, 'pemerintah'), null, 'only on a new numbered line');
});
