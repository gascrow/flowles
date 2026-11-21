import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processFromCanvas, CanvasNode, CanvasFlow } from '../lib/bpmn/fromCanvas';
import type { SOPProcessExtraction } from '../lib/types/process';

const previous: SOPProcessExtraction = {
  processName: 'Cuti',
  elements: [
    { id: 'S', type: 'startEvent', name: 'Mulai', actor: 'Karyawan' },
    { id: 'T1', type: 'userTask', name: 'Ajukan cuti', actor: 'Karyawan', description: 'detail' },
    { id: 'E', type: 'endEvent', name: 'Selesai', actor: 'Sistem' },
  ],
  flows: [],
};

test('a task added on the canvas is included, ordered by position, with flows', () => {
  const nodes: CanvasNode[] = [
    { id: 'E', bpmnType: 'bpmn:EndEvent', name: 'Selesai', x: 600 },
    { id: 'S', bpmnType: 'bpmn:StartEvent', name: 'Mulai', x: 0 },
    { id: 'T1', bpmnType: 'bpmn:UserTask', name: 'Ajukan cuti (edit)', x: 200 },
    { id: 'New', bpmnType: 'bpmn:UserTask', name: 'Cek saldo', x: 400 },
  ];
  const flows: CanvasFlow[] = [
    { id: 'f1', source: 'S', target: 'T1' },
    { id: 'f2', source: 'T1', target: 'New' },
    { id: 'f3', source: 'New', target: 'E', name: 'OK' },
  ];
  const { process, skipped } = processFromCanvas(nodes, flows, previous);
  assert.deepEqual(process.elements.map((e) => e.id), ['S', 'T1', 'New', 'E']);
  assert.equal(process.elements[1].name, 'Ajukan cuti (edit)');
  assert.equal(process.elements[1].actor, 'Karyawan'); // kept from previous data
  assert.equal(process.elements[1].description, 'detail');
  assert.equal(process.elements[2].actor, 'Pelaksana Proses'); // new, no lane
  assert.equal(process.flows.length, 3);
  assert.equal(process.flows[2].condition, 'OK');
  assert.deepEqual(skipped, []);
});

test('in swimlane mode the lane decides the actor', () => {
  const nodes: CanvasNode[] = [{ id: 'T1', bpmnType: 'bpmn:UserTask', name: 'Ajukan', x: 0, lane: 'HRD' }];
  const { process } = processFromCanvas(nodes, [], previous, { useLanes: true });
  assert.equal(process.elements[0].actor, 'HRD');
});

test('unsupported nodes are skipped and their flows bridged', () => {
  const nodes: CanvasNode[] = [
    { id: 'S', bpmnType: 'bpmn:StartEvent', name: 'Mulai', x: 0 },
    { id: 'I', bpmnType: 'bpmn:IntermediateThrowEvent', name: 'Tunggu', x: 100 },
    { id: 'E', bpmnType: 'bpmn:EndEvent', name: 'Selesai', x: 200 },
  ];
  const flows: CanvasFlow[] = [
    { id: 'a', source: 'S', target: 'I' },
    { id: 'b', source: 'I', target: 'E' },
  ];
  const { process, skipped } = processFromCanvas(nodes, flows, previous);
  assert.deepEqual(skipped, ['Tunggu']);
  assert.deepEqual(process.flows.map((f) => [f.sourceRef, f.targetRef]), [['S', 'E']]);
});
