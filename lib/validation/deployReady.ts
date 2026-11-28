import { flowNodes, sequenceFlows } from '../engine/paths';

/**
 * "Siap deploy": what still has to be set by hand before the diagram can run as a workflow (who gets each
 * task, the task form, the decision conditions, the service implementation), read from the BPMN XML so it
 * also covers diagrams edited in a modeler. Deadlines are recommended, not required.
 */

export interface ReadinessItem {
  key: 'assignee' | 'form' | 'conditions' | 'service' | 'deadline';
  label: string;
  required: boolean;
  total: number;
  missing: Array<{ id: string; name: string }>;
}

export interface Readiness {
  items: ReadinessItem[];
  /** Required settings still missing: the manual steps left before deploy. */
  manualSteps: number;
  /** Recommended settings missing (deadlines). */
  recommended: number;
}

const block = (xml: string, tag: string, id: string): string => {
  const re = new RegExp(`<(?:bpmn:)?${tag}\\b[^>]*\\bid="${id}"[^>]*?(?:\\/>|>[\\s\\S]*?<\\/(?:bpmn:)?${tag}>)`);
  return xml.match(re)?.[0] || '';
};

export function deployReadiness(xml: string): Readiness {
  const nodes = flowNodes(xml);
  const flows = sequenceFlows(xml);
  const userTasks = nodes.filter((n) => n.type === 'userTask');
  const services = nodes.filter((n) => n.type === 'serviceTask' || n.type === 'sendTask');
  const timersOn = new Set(
    Array.from(xml.matchAll(/<(?:bpmn:)?boundaryEvent\b([^>]*)>[\s\S]*?<\/(?:bpmn:)?boundaryEvent>/g))
      .filter((m) => /timerEventDefinition/.test(m[0]))
      .map((m) => m[1].match(/attachedToRef="([^"]+)"/)?.[1])
      .filter(Boolean) as string[]
  );
  const name = (n: { id: string; name: string }) => ({ id: n.id, name: n.name || n.id });

  const assignee = userTasks.filter((t) => !/camunda:(?:candidateGroups|assignee|candidateUsers)="[^"]+"/.test(block(xml, 'userTask', t.id).split('>')[0]));
  const form = userTasks.filter((t) => {
    const b = block(xml, 'userTask', t.id);
    return !/camunda:formField\b|camunda:formKey="[^"]+"|camunda:formRef="[^"]+"/.test(b);
  });
  const deadline = userTasks.filter((t) => !timersOn.has(t.id));
  const forks = nodes.filter((n) => n.type === 'exclusiveGateway' && flows.filter((f) => f.source === n.id).length > 1);
  const conditions = forks.filter((g) => {
    const def = block(xml, 'exclusiveGateway', g.id).match(/\bdefault="([^"]+)"/)?.[1];
    return flows.filter((f) => f.source === g.id && f.id !== def).some((f) => !f.expression);
  });
  const service = services.filter((s) => !/camunda:(?:topic|class|expression|delegateExpression)="[^"]+"/.test(block(xml, s.type, s.id).split('>')[0]));

  const items: ReadinessItem[] = [
    { key: 'assignee', label: 'Penanggung jawab tiap user task', required: true, total: userTasks.length, missing: assignee.map(name) },
    { key: 'form', label: 'Form isian tiap user task', required: true, total: userTasks.length, missing: form.map(name) },
    { key: 'conditions', label: 'Kondisi tiap cabang keputusan', required: true, total: forks.length, missing: conditions.map(name) },
    { key: 'service', label: 'Implementasi service task', required: true, total: services.length, missing: service.map(name) },
    { key: 'deadline', label: 'Batas waktu (SLA) tiap user task', required: false, total: userTasks.length, missing: deadline.map(name) },
  ].filter((i) => i.total > 0) as ReadinessItem[];

  return {
    items,
    manualSteps: items.filter((i) => i.required).reduce((n, i) => n + i.missing.length, 0),
    recommended: items.filter((i) => !i.required).reduce((n, i) => n + i.missing.length, 0),
  };
}
