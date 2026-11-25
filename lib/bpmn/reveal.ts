/**
 * Drawing animation for a newly generated diagram: elements appear from the start event to the end,
 * each followed by its outgoing flows, with a short delay. It is only a visual effect on the finished
 * diagram (the log says "menggambar diagram"), not the AI generating elements one by one.
 */
export interface RevealNode {
  id: string;
  /** Shape or connection. Labels, lanes and the process are not part of the order. */
  kind: 'shape' | 'connection';
  isStart?: boolean;
  /** For connections. */
  source?: string;
  target?: string;
  /** For boundary events: the task they are attached to. */
  host?: string;
}

/** Order in which shapes and connections appear (breadth-first from the start events). */
export function revealOrder(nodes: RevealNode[]): string[] {
  const shapes = nodes.filter((n) => n.kind === 'shape');
  const connections = nodes.filter((n) => n.kind === 'connection');
  const outgoing = new Map<string, RevealNode[]>();
  for (const c of connections) {
    if (!c.source) continue;
    outgoing.set(c.source, [...(outgoing.get(c.source) || []), c]);
  }
  const attached = new Map<string, string[]>();
  for (const s of shapes) if (s.host) attached.set(s.host, [...(attached.get(s.host) || []), s.id]);

  const order: string[] = [];
  const seen = new Set<string>();
  const queue: string[] = shapes.filter((s) => s.isStart).map((s) => s.id);
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    order.push(id);
    for (const b of attached.get(id) || []) {
      if (!seen.has(b)) queue.unshift(b);
    }
    for (const c of outgoing.get(id) || []) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        order.push(c.id);
      }
      if (c.target && !seen.has(c.target)) queue.push(c.target);
    }
  };
  while (queue.length) visit(queue.shift()!);
  // Anything unreachable from a start event still appears, at the end.
  for (const s of shapes) visit(s.id);
  for (const c of connections) {
    if (!seen.has(c.id)) {
      seen.add(c.id);
      order.push(c.id);
    }
  }
  return order;
}

/** Delay between two steps: short, and the whole animation stays under about 2.5 seconds. */
export function revealStepMs(count: number): number {
  if (count <= 0) return 0;
  return Math.max(25, Math.min(110, Math.floor(2500 / count)));
}

/**
 * Run the animation on a bpmn-js modeler. Returns a cancel function (a new import cancels the old
 * animation, and everything is made visible again).
 */
export function animateReveal(modeler: any, onDone?: (count: number) => void): () => void {
  const registry = modeler.get('elementRegistry');
  const all: any[] = registry.getAll();
  const nodes: RevealNode[] = [];
  for (const el of all) {
    const type: string = el.type || el.businessObject?.$type || '';
    if (el.type === 'label' || type === 'bpmn:Process' || type === 'bpmn:Collaboration' || type === 'bpmn:Participant' || type === 'bpmn:Lane' || !el.parent) continue;
    if (el.waypoints) nodes.push({ id: el.id, kind: 'connection', source: el.source?.id, target: el.target?.id });
    else nodes.push({ id: el.id, kind: 'shape', isStart: type === 'bpmn:StartEvent', host: el.host?.id });
  }
  const order = revealOrder(nodes);
  const labelsOf = new Map<string, any[]>();
  for (const el of all) if (el.type === 'label' && el.labelTarget) labelsOf.set(el.labelTarget.id, [...(labelsOf.get(el.labelTarget.id) || []), el]);
  const gfxOf = (id: string): SVGElement[] => {
    const el = registry.get(id);
    if (!el) return [];
    return [registry.getGraphics(el), ...(labelsOf.get(id) || []).map((l) => registry.getGraphics(l))].filter(Boolean);
  };

  const hidden: SVGElement[] = [];
  for (const id of order) {
    for (const g of gfxOf(id)) {
      g.style.transition = 'none';
      g.style.opacity = '0';
      hidden.push(g);
    }
  }
  const step = revealStepMs(order.length);
  const timers: ReturnType<typeof setTimeout>[] = [];
  order.forEach((id, i) => {
    timers.push(
      setTimeout(() => {
        for (const g of gfxOf(id)) {
          g.style.transition = 'opacity 180ms ease-out';
          g.style.opacity = '1';
        }
        if (i === order.length - 1) onDone?.(order.length);
      }, i * step)
    );
  });
  const cleanup = () => {
    timers.forEach(clearTimeout);
    hidden.forEach((g) => {
      g.style.opacity = '';
      g.style.transition = '';
    });
  };
  timers.push(setTimeout(cleanup, order.length * step + 400));
  return cleanup;
}
