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
 * unusable: missing arrays, unknown types, duplicate element ids, or a boundary timer that is not
 * attached to a task. Flows pointing at unknown elements are dropped (see `dropped`).
 */
export function parseLlmProcessJson(raw: unknown): SOPProcessExtraction | null {
  return parseLlmProcessJsonDetailed(raw).process;
}

/** Same as `parseLlmProcessJson`, with the reason in Indonesian when it fails (fed back to the LLM). */
export function parseLlmProcessJsonDetailed(
  raw: unknown
): { process: SOPProcessExtraction | null; error?: string; dropped?: string[] } {
  const fail = (error: string) => ({ process: null, error });
  if (typeof raw !== 'string') return fail('Jawaban kosong.');
  // Strip reasoning-model think blocks (DeepSeek-R1, QwQ, etc.) before JSON extraction.
  const stripped = raw.trim().replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const text = stripped
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    // Fallback: extract the outermost {...} when the model wrapped JSON in extra prose.
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try { data = JSON.parse(jsonMatch[0]); } catch { /* fall through */ }
    }
    if (!data) return fail('Jawaban bukan JSON yang valid.');
  }
  if (!data || !Array.isArray(data.elements) || !Array.isArray(data.flows) || data.elements.length === 0) {
    return fail('JSON harus punya array "elements" (tidak kosong) dan array "flows".');
  }

  const ids = new Set<string>();
  const elements = [];
  for (const el of data.elements) {
    if (!el || typeof el.id !== 'string' || !el.id) return fail('Ada elemen tanpa "id".');
    if (ids.has(el.id)) return fail(`Id elemen "${el.id}" dipakai lebih dari sekali.`);
    const type = normalizeType(el.type);
    if (!type) return fail(`Elemen "${el.id}" punya type "${el.type}" yang tidak dikenal.`);
    if (typeof el.name !== 'string') return fail(`Elemen "${el.id}" tidak punya "name".`);
    ids.add(el.id);
    elements.push({ ...el, type });
  }

  const typeOf = new Map(elements.map((e) => [e.id, e.type]));
  for (const el of elements) {
    if (el.type !== 'boundaryTimerEvent') continue;
    const host = typeOf.get(el.attachedToRef);
    if (host !== 'userTask' && host !== 'serviceTask' && host !== 'manualTask') {
      return fail(`boundaryTimerEvent "${el.id}" harus punya attachedToRef ke id sebuah task.`);
    }
  }

  // Small (on-premise) models sometimes emit one broken flow. Drop it instead of rejecting the whole
  // graph: the quality check then reports the step it disconnected and the repair loop reconnects it.
  const flowIds = new Set<string>();
  const flows: any[] = [];
  const dropped: string[] = [];
  data.flows.forEach((f: any, i: number) => {
    if (!f || typeof f !== 'object') return;
    if (!ids.has(f.sourceRef) || !ids.has(f.targetRef)) {
      dropped.push(`Flow "${f.id ?? i}" menunjuk ke elemen yang tidak ada (${f.sourceRef} -> ${f.targetRef}).`);
      return;
    }
    let id = typeof f.id === 'string' && f.id ? f.id : `Flow_auto_${i + 1}`;
    while (flowIds.has(id) || ids.has(id)) id = `${id}_${i + 1}`;
    flowIds.add(id);
    flows.push({ ...f, id, isDefault: f.isDefault === true ? true : undefined });
  });

  // Clarification questions (optional, at most 3, plain strings only).
  const clarifications = (Array.isArray(data.questions) ? data.questions : [])
    .filter((q: any) => q && typeof q.question === 'string' && q.question.trim())
    .slice(0, 3)
    .map((q: any, i: number) => ({
      id: `Q${i + 1}`,
      question: q.question.trim(),
      ...(typeof q.elementId === 'string' && ids.has(q.elementId) ? { elementId: q.elementId } : {}),
      ...(Array.isArray(q.options)
        ? { options: q.options.filter((o: unknown) => typeof o === 'string' && o.trim()).slice(0, 4) }
        : {}),
    }));

  return {
    process: {
      processName: typeof data.processName === 'string' && data.processName ? data.processName : 'Proses SOP',
      elements,
      flows,
      ...(clarifications.length ? { clarifications } : {}),
    },
    ...(dropped.length ? { dropped } : {}),
  };
}
