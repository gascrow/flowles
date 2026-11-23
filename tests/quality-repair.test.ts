import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeProcess, issuesForAi } from '../lib/validation/quality';
import { extractWithSelfRepair, repairProcess, LlmCall, LlmMessage } from '../lib/ai/repair';
import { prepareProcess } from '../lib/bpmn/executable';
import { SAMPLES } from './fixtures/sopSamples';
import type { SOPProcessExtraction } from '../lib/types/process';

const rules = (p: SOPProcessExtraction) => analyzeProcess(p).issues.map((i) => i.rule);

const good: SOPProcessExtraction = {
  processName: 'Izin',
  elements: [
    { id: 'S', type: 'startEvent', name: 'Permohonan Diterima', actor: 'Petugas Loket' },
    { id: 'T1', type: 'userTask', name: 'Verifikasi Kelengkapan Berkas', actor: 'Petugas Loket' },
    { id: 'G', type: 'exclusiveGateway', name: 'Berkas lengkap?', actor: 'Petugas Loket' },
    { id: 'T2', type: 'userTask', name: 'Tanda Tangani Izin', actor: 'Kepala Dinas' },
    { id: 'E1', type: 'endEvent', name: 'Izin Diterbitkan', actor: 'Kepala Dinas' },
    { id: 'E2', type: 'endEvent', name: 'Berkas Dikembalikan', actor: 'Petugas Loket' },
  ],
  flows: [
    { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
    { id: 'f2', sourceRef: 'T1', targetRef: 'G' },
    { id: 'f3', sourceRef: 'G', targetRef: 'T2', condition: 'Lengkap' },
    { id: 'f4', sourceRef: 'G', targetRef: 'E2', condition: 'Tidak lengkap', isDefault: true },
    { id: 'f5', sourceRef: 'T2', targetRef: 'E1' },
  ],
};

test('a well-modelled process has no findings and scores 100', () => {
  const report = analyzeProcess(good);
  assert.deepEqual(report.issues.map((i) => `${i.rule}: ${i.message}`), []);
  assert.equal(report.score, 100);
});

test('dead end, unreachable step and missing end are reported with bpmn.id rule ids', () => {
  const broken: SOPProcessExtraction = {
    ...good,
    elements: [...good.elements.filter((e) => e.type !== 'endEvent'), { id: 'X', type: 'userTask', name: 'Arsipkan Berkas' }],
    flows: good.flows.filter((f) => f.targetRef !== 'E1' && f.targetRef !== 'E2'),
  };
  const r = rules(broken);
  assert.ok(r.includes('end-event-required'));
  assert.ok(r.includes('no-disconnected'));
  assert.ok(r.includes('task-has-outgoing'));
  for (const i of analyzeProcess(broken).issues) assert.match(i.docUrl, /^https:\/\/bpmn\.id\//);
});

test('a loop back without a decision is an error; with a decision it is fine', () => {
  const loop: SOPProcessExtraction = {
    ...good,
    flows: [...good.flows, { id: 'back', sourceRef: 'T2', targetRef: 'T1' }],
  };
  assert.ok(rules(loop).includes('loop-has-exit') === false, 'G inside the cycle offers an exit');

  const noExit: SOPProcessExtraction = {
    processName: 'Loop',
    elements: [
      { id: 'S', type: 'startEvent', name: 'Data Masuk' },
      { id: 'A', type: 'serviceTask', name: 'Sinkronkan Data' },
      { id: 'B', type: 'serviceTask', name: 'Kirim Laporan' },
      { id: 'E', type: 'endEvent', name: 'Laporan Terkirim' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'A' },
      { id: 'f2', sourceRef: 'A', targetRef: 'B' },
      { id: 'f3', sourceRef: 'B', targetRef: 'A' },
    ],
  };
  assert.ok(rules(noExit).includes('loop-has-exit'));
});

test('naming conventions: verb + object for tasks, passive for events, question for gateways', () => {
  const p: SOPProcessExtraction = {
    ...good,
    elements: good.elements.map((e) =>
      e.id === 'T1' ? { ...e, name: 'Dokumen' } : e.id === 'E1' ? { ...e, name: 'Kirim Email' } : e.id === 'G' ? { ...e, name: 'Cek Status' } : e
    ),
  };
  const r = rules(p);
  assert.ok(r.includes('task-name-verb-object'));
  assert.ok(r.includes('event-name-noun-passive'));
  assert.ok(r.includes('gateway-question-label'));
});

test('a task name that starts with its actor is flagged (the lane already says who)', () => {
  const p = { ...good, elements: good.elements.map((e) => (e.id === 'T2' ? { ...e, name: 'Kepala Dinas menandatangani izin' } : e)) };
  assert.ok(rules(p).includes('task-name-without-actor'));
});

test('placeholder branch labels and generic actors are flagged for the AI', () => {
  const reimburse = prepareProcess(SAMPLES.find((s) => s.name === 'reimburse-korporat')!.process);
  const aiRules = issuesForAi(analyzeProcess(reimburse)).map((i) => i.rule);
  assert.ok(aiRules.includes('xor-gateway-has-condition'));

  const generic = { ...good, elements: good.elements.map((e) => (e.id === 'T2' ? { ...e, actor: 'Semua Departemen' } : e)) };
  assert.ok(rules(generic).includes('lane-name-role'));
});

test('structural issues the normalizer fixes are not sent to the AI', () => {
  const raw = SAMPLES.find((s) => s.name === 'reimburse-korporat')!.process;
  const report = analyzeProcess(raw);
  assert.ok(report.issues.some((i) => i.rule === 'no-implicit-split' && i.fixableBy === 'auto'));
  assert.ok(!issuesForAi(report).some((i) => i.rule === 'no-implicit-split'));
});

/** Fake model: answers from a script and records the prompts it received. */
function scriptedLlm(answers: Array<string | null>): LlmCall & { prompts: LlmMessage[][] } {
  const prompts: LlmMessage[][] = [];
  const fn = (async (messages: LlmMessage[]) => {
    prompts.push(messages);
    return answers.shift() ?? null;
  }) as LlmCall & { prompts: LlmMessage[][] };
  fn.prompts = prompts;
  return fn;
}

const withDeadEnd: SOPProcessExtraction = {
  ...good,
  flows: good.flows.filter((f) => f.id !== 'f5'),
};

test('self-repair: findings go back to the model and a better answer replaces the first one', async () => {
  const llm = scriptedLlm([JSON.stringify(withDeadEnd), JSON.stringify(good)]);
  const result = await extractWithSelfRepair('SOP izin', llm);
  assert.equal(result.issuesBefore! > 0, true);
  assert.equal(result.issuesAfter, 0);
  assert.equal(result.rounds.length, 2);
  assert.equal(result.rounds[1].accepted, true);
  assert.equal(result.process!.flows.length, good.flows.length);
  // The repair prompt names the rule and the element.
  const repairPrompt = llm.prompts[1][0].content;
  assert.match(repairPrompt, /task-has-outgoing/);
  assert.match(repairPrompt, /T2/);
  assert.match(repairPrompt, /SOP izin/);
});

test('self-repair: a worse answer is rejected and the loop stops after maxRepairs', async () => {
  const worse = { ...withDeadEnd, elements: withDeadEnd.elements.filter((e) => e.type !== 'startEvent') };
  const llm = scriptedLlm([JSON.stringify(withDeadEnd), JSON.stringify(worse), 'bukan json']);
  const result = await extractWithSelfRepair('SOP', llm, { maxRepairs: 2 });
  assert.equal(result.rounds.length, 3);
  assert.equal(result.rounds[1].accepted, false);
  assert.ok(result.rounds[2].parseError);
  assert.deepEqual(result.process!.elements.map((e) => e.id), withDeadEnd.elements.map((e) => e.id));
  assert.equal(result.issuesAfter, result.issuesBefore);
});

test('self-repair: no repair call when the first answer is already clean', async () => {
  const llm = scriptedLlm([JSON.stringify(good)]);
  const result = await extractWithSelfRepair('SOP', llm);
  assert.equal(llm.prompts.length, 1);
  assert.equal(result.issuesBefore, 0);
});

test('self-repair: invalid JSON gets one retry with the reason', async () => {
  const llm = scriptedLlm(['Berikut diagramnya: ...', JSON.stringify(good)]);
  const result = await extractWithSelfRepair('SOP', llm);
  assert.ok(result.process);
  assert.match(llm.prompts[1][2].content, /bukan JSON yang valid/);
});

test('self-repair: model unreachable gives no process (caller falls back to the local parser)', async () => {
  const result = await extractWithSelfRepair('SOP', scriptedLlm([null]));
  assert.equal(result.process, null);
});

test('repairProcess works on an existing (edited) process', async () => {
  const llm = scriptedLlm([JSON.stringify(good)]);
  const result = await repairProcess(withDeadEnd, llm, { narrative: 'SOP izin' });
  assert.equal(result.issuesAfter, 0);
});

test('SOP coverage: a conditional sentence without any decision in the diagram is flagged for the AI', () => {
  const linear: SOPProcessExtraction = {
    processName: 'Izin',
    sopNarrative: 'Petugas memeriksa berkas. Jika berkas tidak lengkap, petugas mengembalikan berkas.',
    elements: [
      { id: 'S', type: 'startEvent', name: 'Permohonan Diterima' },
      { id: 'T1', type: 'userTask', name: 'Periksa Berkas' },
      { id: 'T2', type: 'userTask', name: 'Kembalikan Berkas' },
      { id: 'E', type: 'endEvent', name: 'Berkas Dikembalikan' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T1' },
      { id: 'f2', sourceRef: 'T1', targetRef: 'T2' },
      { id: 'f3', sourceRef: 'T2', targetRef: 'E' },
    ],
  };
  const issue = analyzeProcess(linear).issues.find((i) => i.rule === 'sop-decision-missing');
  assert.ok(issue);
  assert.equal(issue!.fixableBy, 'ai');
  assert.equal(rules({ ...good, sopNarrative: 'Jika berkas lengkap, kepala dinas menandatangani.' }).includes('sop-decision-missing'), false);
});

test('self-repair: an answer with a broken flow is kept and the disconnected step goes to repair', async () => {
  const broken = { ...good, flows: [...good.flows.filter((f) => f.id !== 'f5'), { id: 'f5', sourceRef: 'T2', targetRef: 'Missing' }] };
  const llm = scriptedLlm([JSON.stringify(broken), JSON.stringify(good)]);
  const result = await extractWithSelfRepair('SOP', llm);
  assert.equal(result.rounds[0].parseError, undefined);
  assert.ok(result.rounds[0].issues.some((i) => i.rule === 'task-has-outgoing'));
  assert.equal(result.issuesAfter, 0);
});
