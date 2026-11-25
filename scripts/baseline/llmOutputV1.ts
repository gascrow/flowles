/* Frozen baseline: the LLM output parser before the improvements (commit 83b44f9). Used only by the benchmark. */
import type { BpmnElementType, SOPProcessExtraction } from '../../lib/types/process';

const ELEMENT_TYPES: readonly BpmnElementType[] = [
  'startEvent',
  'userTask',
  'serviceTask',
  'exclusiveGateway',
  'endEvent',
];

/**
 * Parse the LLM's answer into a process graph the XML generator can render.
 * Strips ```json fences (models add them despite the prompt) and returns null when the graph is
 * unusable: missing arrays, bad types, duplicate ids, or flows pointing at unknown elements.
 */
export function parseLlmProcessJsonV1(raw: unknown): SOPProcessExtraction | null {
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
  for (const el of data.elements) {
    if (!el || typeof el.id !== 'string' || !el.id || ids.has(el.id)) return null;
    if (!ELEMENT_TYPES.includes(el.type) || typeof el.name !== 'string') return null;
    ids.add(el.id);
  }

  const flowIds = new Set<string>();
  for (const f of data.flows) {
    if (!f || typeof f.id !== 'string' || !f.id || flowIds.has(f.id) || ids.has(f.id)) return null;
    if (!ids.has(f.sourceRef) || !ids.has(f.targetRef)) return null;
    flowIds.add(f.id);
  }

  return {
    processName: typeof data.processName === 'string' && data.processName ? data.processName : 'Proses SOP',
    elements: data.elements,
    flows: data.flows,
  };
}
