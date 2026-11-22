import type { BpmnElementType, ProcessElement, ProcessFlow, SOPProcessExtraction } from '../types/process';

/** Flow node as drawn on the canvas (plain data, so the conversion is testable without bpmn-js). */
export interface CanvasNode {
  id: string;
  bpmnType: string; // e.g. 'bpmn:UserTask'
  name: string;
  x: number;
  lane?: string; // lane name when the node sits in a swimlane
}

export interface CanvasFlow {
  id: string;
  source: string;
  target: string;
  name?: string;
}

const DEFAULT_ACTOR = 'Pelaksana Proses';

function mapType(bpmnType: string): BpmnElementType | null {
  switch (bpmnType) {
    case 'bpmn:StartEvent':
      return 'startEvent';
    case 'bpmn:EndEvent':
      return 'endEvent';
    case 'bpmn:ExclusiveGateway':
    case 'bpmn:InclusiveGateway':
    case 'bpmn:ParallelGateway':
    case 'bpmn:EventBasedGateway':
    case 'bpmn:ComplexGateway':
      return 'exclusiveGateway';
    case 'bpmn:ServiceTask':
    case 'bpmn:ScriptTask':
    case 'bpmn:SendTask':
    case 'bpmn:BusinessRuleTask':
      return 'serviceTask';
    case 'bpmn:Task':
    case 'bpmn:UserTask':
    case 'bpmn:ManualTask':
    case 'bpmn:ReceiveTask':
    case 'bpmn:SubProcess':
    case 'bpmn:CallActivity':
      return 'userTask';
    default:
      return null; // intermediate/boundary events etc.: not supported by the XML generator
  }
}

/**
 * Rebuild process data from what is on the canvas, so swimlane, validation and simulation follow
 * manual edits. Nodes are ordered left to right. Actor: the lane (when `useLanes`), else the actor
 * known for that id, else the default. Unsupported nodes are skipped and their flows bridged
 * (A → skipped → B becomes A → B); their names are returned in `skipped`.
 */
export function processFromCanvas(
  nodes: CanvasNode[],
  flows: CanvasFlow[],
  previous: SOPProcessExtraction | null,
  opts: { useLanes?: boolean } = {}
): { process: SOPProcessExtraction; skipped: string[] } {
  const known = new Map((previous?.elements || []).map((e) => [e.id, e]));
  const kept = new Map<string, ProcessElement>();
  const skipped: string[] = [];

  for (const n of [...nodes].sort((a, b) => a.x - b.x)) {
    const type = mapType(n.bpmnType);
    if (!type) {
      skipped.push(n.name || n.id);
      continue;
    }
    const prev = known.get(n.id);
    kept.set(n.id, {
      ...prev,
      id: n.id,
      type,
      name: n.name,
      actor: (opts.useLanes && n.lane) || prev?.actor || n.lane || DEFAULT_ACTOR,
    });
  }

  // Bridge flows across skipped nodes, then keep only flows between kept nodes.
  const nodeIds = new Set(nodes.map((n) => n.id));
  let edges = flows.filter((f) => nodeIds.has(f.source) && nodeIds.has(f.target));
  for (const n of nodes) {
    if (kept.has(n.id)) continue;
    const incoming = edges.filter((f) => f.target === n.id && f.source !== n.id);
    const outgoing = edges.filter((f) => f.source === n.id && f.target !== n.id);
    edges = edges.filter((f) => f.source !== n.id && f.target !== n.id);
    for (const i of incoming) {
      for (const o of outgoing) {
        edges.push({ id: `${i.id}_${o.id}`, source: i.source, target: o.target, name: i.name || o.name });
      }
    }
  }

  const seen = new Set<string>();
  const outFlows: ProcessFlow[] = [];
  for (const f of edges) {
    const key = `${f.source}->${f.target}`;
    if (!kept.has(f.source) || !kept.has(f.target) || seen.has(key)) continue;
    seen.add(key);
    outFlows.push({ id: f.id, sourceRef: f.source, targetRef: f.target, ...(f.name ? { condition: f.name } : {}) });
  }

  return {
    process: {
      ...(previous || {}),
      processName: previous?.processName || 'Proses SOP',
      elements: Array.from(kept.values()),
      flows: outFlows,
      lanes: undefined, // lanes are derived from actors when the XML is generated
    },
    skipped,
  };
}

/** Read flow nodes, sequence flows and lane membership from a bpmn-js modeler. */
export function readCanvas(modeler: any): { nodes: CanvasNode[]; flows: CanvasFlow[] } {
  const all: any[] = modeler.get('elementRegistry').getAll();

  const laneOf = new Map<string, string>();
  for (const el of all) {
    if (el.type === 'bpmn:Lane') {
      for (const ref of el.businessObject?.flowNodeRef || []) laneOf.set(ref.id, el.businessObject.name || '');
    }
  }

  const nodes: CanvasNode[] = [];
  const flows: CanvasFlow[] = [];
  for (const el of all) {
    const bo = el.businessObject;
    if (!bo || el.type === 'label') continue;
    if (el.waypoints) {
      if (bo.$type === 'bpmn:SequenceFlow' && el.source && el.target) {
        flows.push({
          id: el.id,
          source: el.source.id,
          target: el.target.id,
          name: bo.name || bo.conditionExpression?.body || undefined,
        });
      }
    } else if (typeof bo.$instanceOf === 'function' && bo.$instanceOf('bpmn:FlowNode')) {
      nodes.push({ id: el.id, bpmnType: bo.$type, name: bo.name || '', x: el.x ?? 0, lane: laneOf.get(el.id) || undefined });
    }
  }
  return { nodes, flows };
}
