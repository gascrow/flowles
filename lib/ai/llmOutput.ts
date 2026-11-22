import type { BpmnElementType, SOPProcessExtraction } from '../types/process';

const ELEMENT_TYPES: readonly BpmnElementType[] = [
  'startEvent',
  'userTask',
  'serviceTask',
  'manualTask',
  'exclusiveGateway',
  'parallelGateway',
  'intermediateTimerEvent',
  'boundaryTimerEvent',
  'endEvent',
];

/**
 * Spellings smaller (on-premise) models use for the same element. Mapping them keeps a mostly good
 * answer instead of rejecting it for one word.
 */
const TYPE_ALIASES: Record<string, BpmnElementType> = {
  task: 'userTask',
  usertask: 'userTask',
  servicetask: 'serviceTask',
  manualtask: 'manualTask',
  gateway: 'exclusiveGateway',
  xor: 'exclusiveGateway',
  xorgateway: 'exclusiveGateway',
  exclusivegateway: 'exclusiveGateway',
  and: 'parallelGateway',
  andgateway: 'parallelGateway',
  parallelgateway: 'parallelGateway',
  startevent: 'startEvent',
  endevent: 'endEvent',
  timer: 'intermediateTimerEvent',
  timerevent: 'intermediateTimerEvent',
  intermediatetimerevent: 'intermediateTimerEvent',
  intermediatecatchevent: 'intermediateTimerEvent',
  boundarytimerevent: 'boundaryTimerEvent',
  boundaryevent: 'boundaryTimerEvent',
};

function normalizeType(raw: unknown): BpmnElementType | null {
  if (typeof raw !== 'string') return null;
  if ((ELEMENT_TYPES as readonly string[]).includes(raw)) return raw as BpmnElementType;
  return TYPE_ALIASES[raw.replace(/[^a-z]/gi, '').toLowerCase()] || null;
}

/**
 * Parse the LLM's answer into a process graph the XML generator can render.
 * Strips ```json fences (models add them despite the prompt) and returns null when the graph is
 * unusable: missing arrays, unknown types, duplicate ids, flows pointing at unknown elements, or a
 * boundary timer that is not attached to a task.
 */
export function parseLlmProcessJson(raw: unknown): SOPProcessExtraction | null {
  if (typeof raw !== 'string') return null;
  const text = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || !Array.isArray(data.elements) || !Array.isArray(data.flows) || data.elements.length === 0) {
    return null;
  }

  const ids = new Set<string>();
  const elements = [];
  for (const el of data.elements) {
    if (!el || typeof el.id !== 'string' || !el.id || ids.has(el.id)) return null;
    const type = normalizeType(el.type);
    if (!type || typeof el.name !== 'string') return null;
    ids.add(el.id);
    elements.push({ ...el, type });
  }

  const typeOf = new Map(elements.map((e) => [e.id, e.type]));
  for (const el of elements) {
    if (el.type !== 'boundaryTimerEvent') continue;
    const host = typeOf.get(el.attachedToRef);
    if (host !== 'userTask' && host !== 'serviceTask' && host !== 'manualTask') return null;
  }

  const flowIds = new Set<string>();
  for (const f of data.flows) {
    if (!f || typeof f.id !== 'string' || !f.id || flowIds.has(f.id) || ids.has(f.id)) return null;
    if (!ids.has(f.sourceRef) || !ids.has(f.targetRef)) return null;
    flowIds.add(f.id);
  }

  return {
    processName: typeof data.processName === 'string' && data.processName ? data.processName : 'Proses SOP',
    elements,
    flows: data.flows.map((f: any) => ({ ...f, isDefault: f.isDefault === true ? true : undefined })),
  };
}
