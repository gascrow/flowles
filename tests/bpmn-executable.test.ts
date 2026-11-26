import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateBpmnXml } from '../lib/bpmn/xmlGenerator';
import { lintBpmnXml } from '../lib/bpmn/lint';
import { normalizeProcess } from '../lib/bpmn/normalize';
import { makeExecutable, prepareProcess, toIsoDuration, variableFromQuestion } from '../lib/bpmn/executable';
import { parseLlmProcessJson } from '../lib/ai/llmOutput';
import { parseDynamicSopNarrative } from '../lib/ai/dynamicParser';
import { processFromCanvas } from '../lib/bpmn/fromCanvas';
import { SAMPLES, NARRATIVES } from './fixtures/sopSamples';

const sample = (name: string) => SAMPLES.find((s) => s.name === name)!.process;

test('every sample passes bpmnlint recommended and the executable checks, flat and swimlane', async () => {
  const cases = [...SAMPLES.map((s) => s.process), ...NARRATIVES.map((n) => parseDynamicSopNarrative(n.text))];
  for (const process of cases) {
    for (const isSwimlane of [false, true]) {
      const result = await lintBpmnXml(generateBpmnXml(process, { isSwimlane }));
      assert.deepEqual(
        result.issues.map((i) => `${i.rule} @ ${i.elementId}: ${i.message}`),
        [],
        `${process.processName} (${isSwimlane ? 'swimlane' : 'flat'})`
      );
      assert.deepEqual(result.parseWarnings, []);
    }
  }
});

test('lint catches what the old generator produced: plain-text conditions and no default flow', async () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" id="D" targetNamespace="x">
  <bpmn:process id="P" isExecutable="true">
    <bpmn:startEvent id="S" name="Mulai"><bpmn:outgoing>f1</bpmn:outgoing></bpmn:startEvent>
    <bpmn:exclusiveGateway id="G" name="Setuju?"><bpmn:incoming>f1</bpmn:incoming><bpmn:outgoing>f2</bpmn:outgoing><bpmn:outgoing>f3</bpmn:outgoing></bpmn:exclusiveGateway>
    <bpmn:endEvent id="E1" name="Ya"><bpmn:incoming>f2</bpmn:incoming></bpmn:endEvent>
    <bpmn:endEvent id="E2" name="Tidak"><bpmn:incoming>f3</bpmn:incoming></bpmn:endEvent>
    <bpmn:sequenceFlow id="f1" sourceRef="S" targetRef="G" />
    <bpmn:sequenceFlow id="f2" sourceRef="G" targetRef="E1" name="Ya"><bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">Ya</bpmn:conditionExpression></bpmn:sequenceFlow>
    <bpmn:sequenceFlow id="f3" sourceRef="G" targetRef="E2" name="Tidak"><bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">Tidak</bpmn:conditionExpression></bpmn:sequenceFlow>
  </bpmn:process>
</bpmn:definitions>`;
  const result = await lintBpmnXml(xml);
  const rules = result.issues.map((i) => i.rule);
  assert.ok(rules.includes('executable/xor-default'));
  assert.equal(rules.filter((r) => r === 'executable/condition-expression').length, 2);
});

test('normalize: implicit split becomes a parallel gateway and the branches join in a parallel gateway', () => {
  const out = normalizeProcess(sample('reimburse-korporat'));
  const splitFlows = out.flows.filter((f) => f.sourceRef === 'Task_1');
  assert.equal(splitFlows.length, 1);
  const split = out.elements.find((e) => e.id === splitFlows[0].targetRef)!;
  assert.equal(split.type, 'parallelGateway');
  // GW_1 was both a join and a fork: it now has a single incoming flow from a parallel join.
  const intoGw = out.flows.filter((f) => f.targetRef === 'GW_1');
  assert.equal(intoGw.length, 1);
  assert.equal(out.elements.find((e) => e.id === intoGw[0].sourceRef)!.type, 'parallelGateway');
});

test('normalize: a loop back into a task and a shared end event get exclusive joins', () => {
  const izin = normalizeProcess(sample('izin-pemerintah'));
  const intoTask1 = izin.flows.filter((f) => f.targetRef === 'Task_1');
  assert.equal(intoTask1.length, 1);
  assert.equal(izin.elements.find((e) => e.id === intoTask1[0].sourceRef)!.type, 'exclusiveGateway');

  const cuti = normalizeProcess(sample('cuti-korporat'));
  assert.equal(cuti.flows.filter((f) => f.targetRef === 'Task_5').length, 1);
});

test('normalize and makeExecutable are idempotent', () => {
  for (const s of SAMPLES) {
    const once = prepareProcess(s.process);
    assert.deepEqual(prepareProcess(once), once, s.name);
  }
});

test('makeExecutable: one default flow per decision, JUEL expressions, and a form field that sets them', () => {
  const out = makeExecutable(normalizeProcess(sample('izin-pemerintah')));
  const branches = out.flows.filter((f) => f.sourceRef === 'GW_1');
  assert.equal(branches.filter((f) => f.isDefault).length, 1);
  assert.equal(branches.find((f) => f.isDefault)!.condition, 'Tidak lengkap');
  assert.equal(branches.find((f) => !f.isDefault)!.expression, "${berkasLengkap == 'lengkap'}");

  const decider = out.elements.find((e) => e.id === 'Task_2')!;
  const field = decider.formFields!.find((f) => f.id === 'berkasLengkap')!;
  assert.equal(field.type, 'enum');
  assert.deepEqual(field.options!.map((o) => o.id), ['lengkap', 'tidak_lengkap']);
});

test('generated XML carries the executable attributes', () => {
  const xml = generateBpmnXml(sample('izin-sla-paralel'), { isSwimlane: true });
  assert.match(xml, /camunda:candidateGroups="petugas-loket"/);
  assert.match(xml, /<bpmn:serviceTask [^>]*camunda:type="external" camunda:topic="kirim-pengingat-ke-kepala-seksi"/);
  assert.match(xml, /<bpmn:manualTask /);
  assert.match(xml, /<bpmn:boundaryEvent [^>]*cancelActivity="false" attachedToRef="Task_1"/);
  assert.match(xml, /<bpmn:timeDuration xsi:type="bpmn:tFormalExpression">P7D<\/bpmn:timeDuration>/);
  assert.match(xml, /<bpmn:exclusiveGateway id="GW_1" name="Izin disetujui\?" default="F10"/);
  assert.match(xml, /camunda:historyTimeToLive="180"/);
});

test('toIsoDuration understands Indonesian durations', () => {
  assert.equal(toIsoDuration('2 hari'), 'P2D');
  assert.equal(toIsoDuration('30 menit'), 'PT30M');
  assert.equal(toIsoDuration('4 jam'), 'PT4H');
  assert.equal(toIsoDuration('1 minggu'), 'P7D');
  assert.equal(toIsoDuration('3 hari kerja'), 'P3D');
  assert.equal(toIsoDuration('P5D'), 'P5D');
  assert.equal(toIsoDuration('segera'), null);
});

test('variableFromQuestion builds a camelCase process variable', () => {
  assert.equal(variableFromQuestion('Berkas lengkap?'), 'berkasLengkap');
  assert.equal(variableFromQuestion('Apakah nominal di atas 5 juta?'), 'nominalAtas5Juta');
});

test('LLM output: type aliases are accepted and a boundary timer must sit on a task', () => {
  const base = {
    processName: 'X',
    elements: [
      { id: 'S', type: 'StartEvent', name: 'Mulai' },
      { id: 'T', type: 'task', name: 'Periksa Berkas' },
      { id: 'B', type: 'boundaryEvent', name: 'SLA Habis', attachedToRef: 'T' },
      { id: 'E', type: 'endEvent', name: 'Selesai' },
    ],
    flows: [
      { id: 'f1', sourceRef: 'S', targetRef: 'T' },
      { id: 'f2', sourceRef: 'T', targetRef: 'E' },
      { id: 'f3', sourceRef: 'B', targetRef: 'E' },
    ],
  };
  const parsed = parseLlmProcessJson(JSON.stringify(base))!;
  assert.deepEqual(parsed.elements.map((e) => e.type), ['startEvent', 'userTask', 'boundaryTimerEvent', 'endEvent']);

  const broken = { ...base, elements: base.elements.map((e) => (e.id === 'B' ? { ...e, attachedToRef: 'S' } : e)) };
  assert.equal(parseLlmProcessJson(JSON.stringify(broken)), null);
});

test('canvas sync keeps timers, parallel gateways, default flows and expressions', () => {
  const previous = prepareProcess(sample('izin-sla-paralel'));
  const { process, skipped } = processFromCanvas(
    [
      { id: 'Task_1', bpmnType: 'bpmn:UserTask', name: 'Verifikasi Berkas', x: 100 },
      { id: 'Timer_1', bpmnType: 'bpmn:BoundaryEvent', name: 'SLA', x: 150, eventDefinition: 'bpmn:TimerEventDefinition', timerDuration: 'P1D', attachedTo: 'Task_1', cancelActivity: false },
      { id: 'Par_1', bpmnType: 'bpmn:ParallelGateway', name: '', x: 200 },
      { id: 'GW_1', bpmnType: 'bpmn:ExclusiveGateway', name: 'Izin disetujui?', x: 300 },
      { id: 'End_1', bpmnType: 'bpmn:EndEvent', name: 'Izin Terbit', x: 400 },
      { id: 'End_2', bpmnType: 'bpmn:EndEvent', name: 'Permohonan Ditolak', x: 400 },
    ],
    [
      { id: 'F9', source: 'GW_1', target: 'End_1', name: 'Disetujui', expression: "${izinDisetujui == 'disetujui'}" },
      { id: 'F10', source: 'GW_1', target: 'End_2', name: 'Ditolak', isDefault: true },
    ],
    previous
  );
  assert.deepEqual(skipped, []);
  const timer = process.elements.find((e) => e.id === 'Timer_1')!;
  assert.equal(timer.type, 'boundaryTimerEvent');
  assert.equal(timer.attachedToRef, 'Task_1');
  assert.equal(timer.interrupting, false);
  assert.equal(process.elements.find((e) => e.id === 'Par_1')!.type, 'parallelGateway');
  assert.equal(process.flows.find((f) => f.id === 'F10')!.isDefault, true);
  assert.equal(process.flows.find((f) => f.id === 'F9')!.expression, "${izinDisetujui == 'disetujui'}");
});

test('engine-ready export: older files get isExecutable and historyTimeToLive', async () => {
  const { ensureEngineReady } = await import('../lib/bpmn/engineReady');
  const old = '<?xml version="1.0"?><bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" id="d"><bpmn:process id="P" isExecutable="false"><bpmn:startEvent id="S"/></bpmn:process></bpmn:definitions>';
  const fixed = ensureEngineReady(old);
  assert.match(fixed, /xmlns:camunda="http:\/\/camunda.org\/schema\/1.0\/bpmn"/);
  assert.match(fixed, /<bpmn:process id="P" isExecutable="true" camunda:historyTimeToLive="180">/);
  const current = ensureEngineReady(fixed);
  assert.equal(current, fixed, 'files that already have both are unchanged');
  assert.equal((current.match(/historyTimeToLive/g) || []).length, 1);
});

test('engine test run: participant-like decisions and the Cockpit link', async () => {
  const { decisionOptions, decisionVariables, cockpitUrl } = await import('../lib/engine/camunda');
  const xml = "<x>${berkasLengkap == 'tidak_lengkap'}</x><y>${disetujui == 'ya'}</y><z>${disetujui == 'tidak'}</z>";
  const opts = decisionOptions(xml);
  // A negative-only branch is avoided first (default branch), a positive one is taken first.
  assert.deepEqual(opts.get('berkasLengkap'), ['__lainnya__', 'tidak_lengkap']);
  assert.deepEqual(opts.get('disetujui'), ['ya', '__lainnya__', 'tidak']);
  assert.deepEqual(decisionVariables(opts, 0), { berkasLengkap: { value: '__lainnya__', type: 'String' }, disetujui: { value: 'ya', type: 'String' } });
  assert.equal(decisionVariables(opts, 1).disetujui.value, '__lainnya__', 'a repeated step rotates the answers');
  assert.equal(cockpitUrl('http://localhost:8090/engine-rest', 'Process_X:1:abc'), 'http://localhost:8090/camunda/app/cockpit/default/#/process-definition/Process_X:1:abc/runtime');
  assert.equal(cockpitUrl('http://engine.example/api'), undefined);
});

test('each SOP gets its own process key; older files with the shared id are renamed on export', async () => {
  const { processKey } = await import('../lib/bpmn/processKey');
  const { ensureEngineReady } = await import('../lib/bpmn/engineReady');
  assert.equal(processKey('SOP Pengajuan Resign Karyawan'), 'Process_SOP_Pengajuan_Resign_Karyawan');
  assert.equal(processKey('  '), 'Process_SOP');
  const old = '<bpmn:definitions xmlns:camunda="http://camunda.org/schema/1.0/bpmn"><bpmn:participant processRef="Process_SOP2Flow_1"/><bpmn:process id="Process_SOP2Flow_1" isExecutable="true" camunda:historyTimeToLive="180"/></bpmn:definitions>';
  const fixed = ensureEngineReady(old, 'SOP Cuti');
  assert.ok(!fixed.includes('Process_SOP2Flow_1'));
  assert.equal((fixed.match(/Process_SOP_Cuti/g) || []).length, 2, 'process id and its reference both renamed');
});
