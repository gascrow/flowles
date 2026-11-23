import { test } from 'node:test';
import assert from 'node:assert/strict';
import { looksLikeSop, countSteps, parseAssistantReply, buildAssistantPrompt, summarizeProcess } from '../lib/ai/assistant';
import { changeLine } from '../lib/ai/refine';
import { toStoredChat, fromStoredChat } from '../lib/chat/history';
import type { SOPProcessExtraction } from '../lib/types/process';

const SOP = `SOP Penerbitan Izin Usaha
1. Pemohon mengajukan berkas permohonan ke loket.
2. Petugas Loket memeriksa kelengkapan berkas paling lama 30 menit.
3. Jika lengkap, Kepala Seksi melakukan verifikasi teknis; jika tidak, berkas dikembalikan.
4. Kepala Dinas menandatangani surat izin.`;

test('assistant: a pasted SOP is recognised, a question is not', () => {
  assert.equal(looksLikeSop(SOP), true);
  assert.equal(countSteps(SOP), 4);
  assert.equal(looksLikeSop('| No | Kegiatan | Pelaksana |\n| 1 | Terima berkas | Loket |\n| 2 | Periksa | Kasi |'), true);
  assert.equal(looksLikeSop('Apa bedanya exclusive gateway dan parallel gateway?'), false);
  assert.equal(looksLikeSop('Kenapa ada lane Kepala Dinas di diagram saya?'), false);
  assert.equal(looksLikeSop('Tambahkan persetujuan manajer setelah verifikasi.'), false);
});

test('assistant: replies and proposed actions are parsed; nothing unusable becomes an action', () => {
  assert.deepEqual(parseAssistantReply('{"reply":"Gateway adalah titik keputusan.","action":"none"}'), {
    reply: 'Gateway adalah titik keputusan.',
    action: null,
  });
  const gen = parseAssistantReply(
    JSON.stringify({ reply: 'Siap dibuat.', action: 'generate', sop: '1. Staf mengajukan cuti.\n2. Manajer menyetujui cuti.' })
  );
  assert.equal(gen?.action?.kind, 'generate');
  const refine = parseAssistantReply('```json\n{"reply":"Bisa.","action":"refine","instruction":"Tambahkan persetujuan Manajer setelah verifikasi"}\n```');
  assert.deepEqual(refine?.action, { kind: 'refine', instruction: 'Tambahkan persetujuan Manajer setelah verifikasi' });
  // "generate" without a usable SOP is only a reply.
  assert.equal(parseAssistantReply('{"reply":"Siap","action":"generate","sop":"x"}')?.action, null);
  // Plain text is shown as an answer, never run as an action.
  assert.deepEqual(parseAssistantReply('Halo, ada yang bisa dibantu?'), { reply: 'Halo, ada yang bisa dibantu?', action: null });
  assert.equal(parseAssistantReply(null), null);
  assert.equal(parseAssistantReply('{"reply":"","action":"none"}'), null);
});

test('assistant: the prompt carries the conversation, SOP and diagram, and the confirmation rule', () => {
  const process = {
    processName: 'Izin Usaha',
    elements: [
      { id: 's', type: 'startEvent', name: 'Mulai' },
      { id: 't', type: 'userTask', name: 'Periksa berkas', actor: 'Petugas Loket', slaDuration: '30 menit' },
      { id: 'e', type: 'endEvent', name: 'Selesai' },
    ],
    flows: [{ id: 'f', sourceRef: 's', targetRef: 't' }],
    clarifications: [{ id: 'Q1', question: 'Apa yang terjadi jika berkas ditolak?' }],
  } as unknown as SOPProcessExtraction;
  const summary = summarizeProcess(process);
  assert.match(summary, /Pelaksana \(lane\): Petugas Loket/);
  assert.match(summary, /userTask: Periksa berkas \(Petugas Loket\) \[batas 30 menit\]/);
  assert.match(summary, /berkas ditolak/);
  assert.equal(summarizeProcess(null), '');

  const prompt = buildAssistantPrompt({
    turns: [{ sender: 'user', content: 'Kenapa ada gateway di sini?' }],
    sop: SOP,
    diagramSummary: summary,
    orgType: 'pemerintah',
  });
  assert.match(prompt, /PENGGUNA: Kenapa ada gateway di sini\?/);
  assert.match(prompt, /Petugas Loket memeriksa/);
  assert.match(prompt, /DIAGRAM BPMN SAAT INI/);
  assert.match(prompt, /pengguna yang mengonfirmasi/);
  assert.match(buildAssistantPrompt({ turns: [{ sender: 'user', content: 'Halo' }] }), /DIAGRAM: \(belum ada\)/);
});

test('assistant: a confirmed change is recorded in the SOP; proposed actions survive chat history', () => {
  assert.equal(changeLine('  Tambahkan persetujuan Manajer '), 'Perubahan: Tambahkan persetujuan Manajer');
  const stored = toStoredChat([
    { id: '1', sender: 'assistant', content: 'Siap', timestamp: '', action: { kind: 'generate', sop: SOP } },
    { id: '2', sender: 'assistant', content: 'Ubah?', timestamp: '', action: { kind: 'refine', instruction: 'Hapus langkah 4' }, actionState: 'done' },
  ]);
  assert.equal(stored[0].actionState, 'pending');
  const restored = fromStoredChat(JSON.parse(JSON.stringify(stored)));
  assert.deepEqual(restored[0].action, { kind: 'generate', sop: SOP });
  assert.equal(restored[1].actionState, 'done');
  // A forged action shape is dropped.
  assert.equal(fromStoredChat([{ id: 'x', sender: 'assistant', content: 'y', action: { kind: 'deploy', url: 'http://x' } }])[0].action, undefined);
});
