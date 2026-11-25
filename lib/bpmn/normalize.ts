import type { ProcessElement, ProcessFlow, SOPProcessExtraction } from '../types/process';

/**
 * Structural normalization so the graph follows BPMN 2.0 / bpmnlint `recommended` / bpmn.id:
 *
 * 1. Implicit split: a task or event with several outgoing flows gets an explicit gateway
 *    (exclusive when any branch has a condition, parallel otherwise).
 * 2. Implicit join: any node with several incoming flows, other than a pure joining gateway,
 *    gets an explicit joining gateway in front of it (parallel when every branch comes from the same
 *    parallel split, exclusive otherwise). This also splits gateways that both join and fork.
 * 3. Superfluous gateway: a gateway with one incoming and one outgoing flow is removed.
 * 4. Gateway labels: a forking exclusive gateway gets a question label; its branches get labels.
 *
 * Idempotent: running it on its own output changes nothing.
 */
export function normalizeProcess(data: SOPProcessExtraction): SOPProcessExtraction {
  const elements: ProcessElement[] = data.elements.map((e) => ({ ...e }));
  let flows: ProcessFlow[] = data.flows.map((f) => ({ ...f }));
  const byId = new Map(elements.map((e) => [e.id, e]));
  const usedIds = new Set<string>([...elements.map((e) => e.id), ...flows.map((f) => f.id)]);

  const freshId = (base: string) => {
    let id = base;
    for (let i = 2; usedIds.has(id); i++) id = `${base}_${i}`;
    usedIds.add(id);
    return id;
  };
  const outOf = (id: string) => flows.filter((f) => f.sourceRef === id);
  const into = (id: string) => flows.filter((f) => f.targetRef === id);
  const isGateway = (el?: ProcessElement) =>
    !!el && (el.type === 'exclusiveGateway' || el.type === 'parallelGateway');

  const addElement = (el: ProcessElement, before?: string) => {
    const idx = before ? elements.findIndex((e) => e.id === before) : -1;
    if (idx >= 0) elements.splice(idx, 0, el);
    else elements.push(el);
    byId.set(el.id, el);
  };

  // 3 (first pass). Drop pass-through gateways so they do not hide splits or joins.
  removeSuperfluousGateways();

  // 1. Implicit splits.
  for (const el of [...elements]) {
    if (isGateway(el) || el.type === 'endEvent') continue;
    const out = outOf(el.id);
    if (out.length < 2) continue;

    const conditional = out.some((f) => f.condition || f.expression || f.isDefault);
    const gw: ProcessElement = {
      id: freshId(`Gateway_Split_${el.id}`),
      type: conditional ? 'exclusiveGateway' : 'parallelGateway',
      name: conditional ? `Lanjut setelah ${el.name}?` : '',
      actor: el.actor,
    };
    addElement(gw, elements[elements.indexOf(el) + 1]?.id);
    for (const f of out) f.sourceRef = gw.id;
    flows.push({ id: freshId(`Flow_${el.id}_${gw.id}`), sourceRef: el.id, targetRef: gw.id });
  }

  // 2. Implicit joins (also separates join + fork on one gateway).
  for (const el of [...elements]) {
    const inc = into(el.id);
    if (inc.length < 2) continue;
    if (isGateway(el) && outOf(el.id).length <= 1) continue; // already a pure join

    const parallel = joinsParallelSplit(el.id);
    const gw: ProcessElement = {
      id: freshId(`Gateway_Join_${el.id}`),
      type: parallel ? 'parallelGateway' : 'exclusiveGateway',
      name: '',
      actor: el.actor,
    };
    addElement(gw, el.id);
    for (const f of inc) {
      f.targetRef = gw.id;
      // A label on a flow into a join is superfluous unless the flow leaves a decision.
      if (!isGateway(byId.get(f.sourceRef))) delete f.condition;
    }
    flows.push({ id: freshId(`Flow_${gw.id}_${el.id}`), sourceRef: gw.id, targetRef: el.id });
  }

  // 3 (second pass). Steps 1 and 2 can leave pass-through gateways next to existing ones.
  removeSuperfluousGateways();

  // 4. Labels on decisions.
  for (const el of elements) {
    if (el.type !== 'exclusiveGateway') continue;
    const out = outOf(el.id);
    if (out.length < 2) continue;
    if (!el.name || !el.name.trim()) el.name = 'Keputusan diambil?';
    out.forEach((f, i) => {
      if (!f.condition || !f.condition.trim()) f.condition = f.isDefault ? 'Lainnya' : `Opsi ${i + 1}`;
    });
  }
  for (const el of elements) {
    if (el.type !== 'parallelGateway') continue;
    // Conditions are not allowed after a parallel gateway (bpmn.id); keep descriptive names only.
    for (const f of outOf(el.id)) {
      delete f.expression;
      delete f.isDefault;
    }
  }

  return { ...data, elements, flows };

  function removeSuperfluousGateways() {
    for (const el of [...elements]) {
      if (!isGateway(el)) continue;
      const inc = into(el.id);
      const out = outOf(el.id);
      if (inc.length !== 1 || out.length !== 1) continue;
      const [i] = inc;
      const [o] = out;
      flows = flows.filter((f) => f !== o);
      i.targetRef = o.targetRef;
      if (!i.condition && o.condition && isGateway(byId.get(i.sourceRef))) i.condition = o.condition;
      elements.splice(elements.indexOf(el), 1);
      byId.delete(el.id);
    }
  }

  /** True when every incoming branch traces back to one parallel split without passing a decision. */
  function joinsParallelSplit(nodeId: string): boolean {
    const origins = into(nodeId).map((f) => branchOrigin(f.sourceRef, new Set()));
    if (origins.some((o) => !o)) return false;
    const first = origins[0]!;
    return byId.get(first)?.type === 'parallelGateway' && origins.every((o) => o === first);
  }

  function branchOrigin(nodeId: string, seen: Set<string>): string | null {
    if (seen.has(nodeId)) return null;
    seen.add(nodeId);
    const el = byId.get(nodeId);
    if (!el) return null;
    if (isGateway(el) && outOf(nodeId).length > 1) return nodeId;
    const inc = into(nodeId);
    if (inc.length !== 1) return null;
    return branchOrigin(inc[0].sourceRef, seen);
  }
}
