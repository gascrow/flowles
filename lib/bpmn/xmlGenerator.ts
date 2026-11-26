import { processKey } from './processKey';
import { SOPProcessExtraction, ProcessElement, ProcessFlow } from '../types/process';
import { prepareProcess, toIsoDuration } from './executable';

interface ElementPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  laneId?: string;
}

interface LaneBox {
  id: string;
  name: string;
  y: number;
  height: number;
  elementIds: string[];
}

interface Layout {
  positions: Map<string, ElementPosition>;
  lanes: LaneBox[];
  poolWidth: number;
  poolHeight: number;
  backEdges: Set<string>;
}

const POOL_X = 140;
const LANE_HEADER = 30;
const BASE_CENTER_X = 260;
const COLUMN = 170;
const ROW = 130;
const TOP_Y = 120;
const DEFAULT_ACTOR = 'Pelaksana Proses';

function escapeXml(unsafe: string): string {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Valid XML NCName for ids coming from an LLM ("Task 1" → "Task_1", "1a" → "_1a"). */
function ncName(id: string): string {
  const clean = (id || 'id').replace(/[^A-Za-z0-9_.-]/g, '_');
  return /^[A-Za-z_]/.test(clean) ? clean : `_${clean}`;
}

/** Lane / candidate group key: "Kepala Dinas" → "kepala-dinas". */
export function groupKey(actor: string): string {
  return (
    actor
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'pelaksana'
  );
}

function getElementDimensions(type: string): { width: number; height: number } {
  switch (type) {
    case 'startEvent':
    case 'endEvent':
    case 'intermediateTimerEvent':
    case 'boundaryTimerEvent':
      return { width: 36, height: 36 };
    case 'exclusiveGateway':
    case 'parallelGateway':
      return { width: 50, height: 50 };
    default:
      return { width: 120, height: 80 };
  }
}

const isEventOrGateway = (type: string) => getElementDimensions(type).width < 100;

/**
 * Layered layout: column = longest path from the start (back edges of loops ignored), row = branch.
 * In swimlane mode the row is a sub-row inside the actor's lane.
 */
function calculateLayout(elements: ProcessElement[], flows: ProcessFlow[], isSwimlane: boolean): Layout {
  const byId = new Map(elements.map((e) => [e.id, e]));
  const boundaries = elements.filter((e) => e.type === 'boundaryTimerEvent' && e.attachedToRef && byId.has(e.attachedToRef));
  const boundaryHost = new Map(boundaries.map((b) => [b.id, b.attachedToRef!]));
  const nodes = elements.filter((e) => !boundaryHost.has(e.id));
  const hostOf = (id: string) => boundaryHost.get(id) || id;

  // Edges between layout nodes (a flow out of a boundary event leaves its host task).
  const edges = flows
    .filter((f) => byId.has(f.sourceRef) && byId.has(f.targetRef))
    .map((f) => ({ id: f.id, from: hostOf(f.sourceRef), to: f.targetRef, viaBoundary: boundaryHost.has(f.sourceRef) }));
  const out = new Map<string, typeof edges>();
  nodes.forEach((n) => out.set(n.id, []));
  edges.forEach((e) => out.get(e.from)?.push(e));

  // Back edges via DFS from the start events, then from anything not reached.
  const backEdges = new Set<string>();
  const state = new Map<string, 1 | 2>();
  const dfs = (id: string) => {
    state.set(id, 1);
    for (const e of out.get(id) || []) {
      const s = state.get(e.to);
      if (s === 1) backEdges.add(e.id);
      else if (!s) dfs(e.to);
    }
    state.set(id, 2);
  };
  const starts = nodes.filter((n) => n.type === 'startEvent');
  [...starts, ...nodes].forEach((n) => !state.has(n.id) && dfs(n.id));

  // Longest-path ranks over the DAG (Kahn's order).
  const forward = edges.filter((e) => !backEdges.has(e.id) && e.from !== e.to);
  const indeg = new Map(nodes.map((n) => [n.id, 0]));
  forward.forEach((e) => indeg.set(e.to, (indeg.get(e.to) || 0) + 1));
  const rank = new Map(nodes.map((n) => [n.id, 0]));
  const order: string[] = [];
  const queue = nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const e of forward.filter((x) => x.from === id)) {
      rank.set(e.to, Math.max(rank.get(e.to) || 0, (rank.get(id) || 0) + 1));
      indeg.set(e.to, (indeg.get(e.to) || 0) - 1);
      if (indeg.get(e.to) === 0) queue.push(e.to);
    }
  }
  nodes.forEach((n) => !order.includes(n.id) && order.push(n.id));

  // Lanes: the start event's actor first (it initiates), then by first appearance.
  const actorOf = (el: ProcessElement) => (el.actor || DEFAULT_ACTOR).trim();
  const startActor = starts[0] ? actorOf(starts[0]) : null;
  const actors = Array.from(new Set(nodes.map(actorOf)));
  if (startActor) actors.sort((a, b) => (a === startActor ? -1 : b === startActor ? 1 : 0));
  const laneKey = (id: string) => (isSwimlane ? actorOf(byId.get(id)!) : '');

  // Rows: a child inherits its parent's row; extra branches take the next free row in that column.
  const row = new Map<string, number>();
  const taken = new Set<string>();
  const slot = (id: string, r: number) => `${laneKey(id)}|${rank.get(id)}|${r}`;
  const assign = (id: string, preferred: number) => {
    let r = preferred;
    while (taken.has(slot(id, r))) r++;
    row.set(id, r);
    taken.add(slot(id, r));
  };
  for (const id of order) {
    if (!row.has(id)) assign(id, 0);
    const r = row.get(id)!;
    // Branches are counted per lane: the first branch that stays in this lane keeps the row.
    let sameLaneBranch = 0;
    for (const e of out.get(id) || []) {
      if (backEdges.has(e.id) || row.has(e.to)) continue;
      const sameLane = laneKey(e.to) === laneKey(id);
      if (e.viaBoundary) assign(e.to, sameLane ? r + 1 : 0);
      else assign(e.to, sameLane ? r + sameLaneBranch++ : 0);
    }
  }

  // Lane boxes.
  const lanes: LaneBox[] = [];
  let y = TOP_Y;
  const laneTop = new Map<string, number>();
  (isSwimlane ? actors : ['']).forEach((actor, i) => {
    const members = nodes.filter((n) => laneKey(n.id) === actor);
    const rows = Math.max(1, ...members.map((n) => (row.get(n.id) || 0) + 1));
    const height = Math.max(160, rows * ROW + 30);
    laneTop.set(actor, y);
    lanes.push({ id: `Lane_${i + 1}`, name: actor, y, height, elementIds: [] });
    y += height;
  });

  const positions = new Map<string, ElementPosition>();
  const laneByActor = new Map(lanes.map((l) => [l.name, l]));
  let maxRight = 0;
  for (const n of nodes) {
    const { width, height } = getElementDimensions(n.type);
    const lane = laneByActor.get(laneKey(n.id))!;
    const centerX = BASE_CENTER_X + (rank.get(n.id) || 0) * COLUMN;
    const centerY = (laneTop.get(laneKey(n.id)) || TOP_Y) + 80 + (row.get(n.id) || 0) * ROW;
    positions.set(n.id, { x: centerX - width / 2, y: centerY - height / 2, width, height, laneId: lane.id });
    lane.elementIds.push(n.id);
    maxRight = Math.max(maxRight, centerX + width / 2);
  }

  // Boundary timers sit on the bottom edge of their task, spread out when there are several.
  const perHost = new Map<string, number>();
  for (const b of boundaries) {
    const host = positions.get(b.attachedToRef!);
    if (!host) continue;
    const k = perHost.get(b.attachedToRef!) || 0;
    perHost.set(b.attachedToRef!, k + 1);
    positions.set(b.id, { x: host.x + host.width - 46 - k * 42, y: host.y + host.height - 18, width: 36, height: 36, laneId: host.laneId });
    lanes.find((l) => l.id === host.laneId)?.elementIds.push(b.id);
  }

  return {
    positions,
    lanes: isSwimlane ? lanes : [],
    poolWidth: Math.max(900, maxRight - POOL_X + 120),
    poolHeight: y - TOP_Y,
    backEdges: new Set(flows.filter((f) => backEdges.has(f.id)).map((f) => f.id)),
  };
}

type Point = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

/** True when an axis-aligned segment passes through the inside of a box (a 4px margin is allowed). */
function segmentHitsBox(a: Point, b: Point, box: Box): boolean {
  const m = 4;
  const left = box.x + m;
  const right = box.x + box.width - m;
  const top = box.y + m;
  const bottom = box.y + box.height - m;
  if (a.x === b.x) {
    return a.x > left && a.x < right && Math.max(a.y, b.y) > top && Math.min(a.y, b.y) < bottom;
  }
  if (a.y === b.y) {
    return a.y > top && a.y < bottom && Math.max(a.x, b.x) > left && Math.min(a.x, b.x) < right;
  }
  return false;
}

function routeHits(points: Point[], obstacles: Box[]): number {
  let hits = 0;
  for (let i = 0; i < points.length - 1; i++) {
    for (const o of obstacles) if (segmentHitsBox(points[i], points[i + 1], o)) hits++;
  }
  return hits;
}

/**
 * Orthogonal route for a sequence flow. Candidate routes are tried in order of preference and the
 * first one that does not cross another shape wins (else the one with the fewest crossings).
 */
function routeEdge(
  s: ElementPosition,
  t: ElementPosition,
  sourceType: string,
  isBack: boolean,
  backIndex: number,
  obstacles: Box[]
): Point[] {
  const sCx = s.x + s.width / 2;
  const sCy = s.y + s.height / 2;
  const tCx = t.x + t.width / 2;
  const tCy = t.y + t.height / 2;
  const r = (pts: Point[]) => pts.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));

  if (isBack) {
    // Loop back: pass above or below everything between target and source, whichever is clear.
    const span = obstacles.filter((o) => o.x + o.width > tCx && o.x < sCx);
    const top = Math.min(s.y, t.y, ...span.map((o) => o.y)) - 20 - backIndex * 12;
    const bottom = Math.max(s.y + s.height, t.y + t.height, ...span.map((o) => o.y + o.height)) + 20 + backIndex * 12;
    const above = [
      { x: sCx, y: s.y },
      { x: sCx, y: top },
      { x: tCx, y: top },
      { x: tCx, y: t.y },
    ];
    const below = [
      { x: sCx, y: s.y + s.height },
      { x: sCx, y: bottom },
      { x: tCx, y: bottom },
      { x: tCx, y: t.y + t.height },
    ];
    const travel = (pts: Point[]) => Math.abs(pts[1].y - pts[0].y) + Math.abs(pts[3].y - pts[2].y);
    const ha = routeHits(above, obstacles);
    const hb = routeHits(below, obstacles);
    return r(ha < hb || (ha === hb && travel(above) <= travel(below)) ? above : below);
  }

  const sRight = s.x + s.width;
  const corridorNearTarget = Math.max(sRight + 15, tCx - COLUMN / 2);
  const corridorNearSource = Math.min(t.x - 15, sCx + COLUMN / 2);
  const viaCorridor = (cx: number) =>
    sourceType === 'boundaryTimerEvent'
      ? [
          { x: sCx, y: s.y + s.height },
          { x: sCx, y: s.y + s.height + 20 },
          { x: cx, y: s.y + s.height + 20 },
          { x: cx, y: tCy },
          { x: t.x, y: tCy },
        ]
      : [
          { x: sRight, y: sCy },
          { x: cx, y: sCy },
          { x: cx, y: tCy },
          { x: t.x, y: tCy },
        ];

  const candidates: Point[][] = [];
  if (Math.abs(sCy - tCy) < 2) {
    candidates.push([
      { x: sRight, y: sCy },
      { x: t.x, y: tCy },
    ]);
  } else if (sourceType === 'boundaryTimerEvent') {
    candidates.push([
      { x: sCx, y: s.y + s.height },
      { x: sCx, y: tCy },
      { x: t.x, y: tCy },
    ]);
  } else if (sourceType === 'exclusiveGateway' || sourceType === 'parallelGateway') {
    // Leave a forking gateway from its top or bottom corner, then run straight into the target.
    const exitY = tCy > sCy ? s.y + s.height : s.y;
    candidates.push([
      { x: sCx, y: exitY },
      { x: sCx, y: tCy },
      { x: t.x, y: tCy },
    ]);
  } else {
    // Run along the source row, then enter the target (typically a joining gateway) from top or bottom.
    const entryY = sCy > tCy ? t.y + t.height : t.y;
    candidates.push([
      { x: sRight, y: sCy },
      { x: tCx, y: sCy },
      { x: tCx, y: entryY },
    ]);
  }
  candidates.push(viaCorridor(corridorNearSource), viaCorridor(corridorNearTarget));

  let best = candidates[0];
  let bestHits = Infinity;
  for (const c of candidates) {
    const hits = routeHits(c, obstacles);
    if (hits === 0) return r(c);
    if (hits < bestHits) {
      best = c;
      bestHits = hits;
    }
  }
  return r(best);
}

/** Label position for a flow: beside the first bend, or centred above a straight line. */
function flowLabelBounds(pts: Point[]): { x: number; y: number } {
  if (pts.length === 2) return { x: Math.round((pts[0].x + pts[1].x) / 2 - 35), y: pts[0].y - 18 };
  const [a, b] = pts;
  if (a.x === b.x) return { x: a.x + 6, y: Math.round((a.y + b.y) / 2 - 7) };
  return { x: a.x + 6, y: a.y - 18 };
}

function documentation(el: ProcessElement): string {
  const sla = el.slaDuration ? ` [SLA: ${el.slaDuration}${toIsoDuration(el.slaDuration) ? ` = ${toIsoDuration(el.slaDuration)}` : ''}]` : '';
  const text = `${el.description || ''}${sla}`.trim();
  return text ? `    <bpmn:documentation>${escapeXml(text)}</bpmn:documentation>` : '';
}

function formDataXml(el: ProcessElement): string {
  if (!el.formFields || el.formFields.length === 0) return '';
  const fields = el.formFields
    .map((f) => {
      const type = f.type === 'file' ? 'string' : f.type === 'number' ? 'long' : f.type;
      const def = f.defaultValue ? ` defaultValue="${escapeXml(f.defaultValue)}"` : '';
      const validation = f.required
        ? `\n          <camunda:validation>\n            <camunda:constraint name="required" />\n          </camunda:validation>`
        : '';
      const values = (f.options || [])
        .map((o) => `\n          <camunda:value id="${escapeXml(o.id)}" name="${escapeXml(o.label)}" />`)
        .join('');
      const body = validation + values;
      const open = `        <camunda:formField id="${escapeXml(ncName(f.id))}" label="${escapeXml(f.label)}" type="${type}"${def}`;
      return body ? `${open}>${body}\n        </camunda:formField>` : `${open} />`;
    })
    .join('\n');
  return `    <bpmn:extensionElements>\n      <camunda:formData>\n${fields}\n      </camunda:formData>\n    </bpmn:extensionElements>`;
}

/**
 * Generate executable BPMN 2.0 XML (with Diagram Interchange) from process data.
 * The data is normalized and enriched first (see `prepareProcess`), so the output passes bpmnlint
 * `recommended` and can be deployed to a Camunda 7 compatible engine.
 */
export function generateBpmnXml(input: SOPProcessExtraction, options: { isSwimlane?: boolean } = {}): string {
  const data = prepareProcess(input);
  const isSwimlane = Boolean(options.isSwimlane);
  const processId = processKey(data.processName);
  const processName = escapeXml(data.processName || 'Prosedur Operasional');
  const id = (raw: string) => escapeXml(ncName(raw));
  const byId = new Map(data.elements.map((e) => [e.id, e]));

  const layout = calculateLayout(data.elements, data.flows, isSwimlane);
  const { positions } = layout;

  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  data.elements.forEach((el) => {
    incoming.set(el.id, []);
    outgoing.set(el.id, []);
  });
  data.flows.forEach((f) => {
    outgoing.get(f.sourceRef)?.push(f.id);
    incoming.get(f.targetRef)?.push(f.id);
  });

  const elementsXml = data.elements.map((el) => {
    const attrs: string[] = [`id="${id(el.id)}"`];
    if (el.name) attrs.push(`name="${escapeXml(el.name)}"`);
    const children: string[] = [];
    const doc = documentation(el);
    if (doc) children.push(doc);

    let tag: string;
    switch (el.type) {
      case 'startEvent':
        tag = 'startEvent';
        break;
      case 'endEvent':
        tag = 'endEvent';
        break;
      case 'exclusiveGateway':
      case 'parallelGateway': {
        tag = el.type;
        const def = data.flows.find((f) => f.sourceRef === el.id && f.isDefault);
        if (def && el.type === 'exclusiveGateway') attrs.push(`default="${id(def.id)}"`);
        break;
      }
      case 'serviceTask':
        tag = 'serviceTask';
        attrs.push('camunda:type="external"', `camunda:topic="${escapeXml(groupKey(el.name || el.id))}"`);
        break;
      case 'manualTask':
        tag = 'manualTask';
        break;
      case 'intermediateTimerEvent':
        tag = 'intermediateCatchEvent';
        break;
      case 'boundaryTimerEvent':
        tag = 'boundaryEvent';
        attrs.push(`cancelActivity="${el.interrupting ? 'true' : 'false'}"`, `attachedToRef="${id(el.attachedToRef || '')}"`);
        break;
      case 'userTask':
      default:
        tag = 'userTask';
        attrs.push(`camunda:candidateGroups="${escapeXml(groupKey(el.actor || DEFAULT_ACTOR))}"`);
        break;
    }
    if (tag === 'userTask') {
      const form = formDataXml(el);
      if (form) children.push(form);
    }
    if (el.type !== 'boundaryTimerEvent') {
      (incoming.get(el.id) || []).forEach((fid) => children.push(`    <bpmn:incoming>${id(fid)}</bpmn:incoming>`));
    }
    (outgoing.get(el.id) || []).forEach((fid) => children.push(`    <bpmn:outgoing>${id(fid)}</bpmn:outgoing>`));
    if (el.type === 'intermediateTimerEvent' || el.type === 'boundaryTimerEvent') {
      children.push(
        `    <bpmn:timerEventDefinition id="TimerDef_${id(el.id)}">\n      <bpmn:timeDuration xsi:type="bpmn:tFormalExpression">${escapeXml(el.timerDuration || 'P1D')}</bpmn:timeDuration>\n    </bpmn:timerEventDefinition>`
      );
    }
    return `  <bpmn:${tag} ${attrs.join(' ')}>\n${children.join('\n')}\n  </bpmn:${tag}>`;
  });

  const flowsXml = data.flows.map((f) => {
    const name = f.condition ? ` name="${escapeXml(f.condition)}"` : '';
    const head = `  <bpmn:sequenceFlow id="${id(f.id)}" sourceRef="${id(f.sourceRef)}" targetRef="${id(f.targetRef)}"${name}`;
    const src = byId.get(f.sourceRef);
    if (f.expression && !f.isDefault && src?.type === 'exclusiveGateway') {
      return `${head}>\n    <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">${escapeXml(f.expression)}</bpmn:conditionExpression>\n  </bpmn:sequenceFlow>`;
    }
    return `${head} />`;
  });

  // Pool and lanes.
  let laneSetXml = '';
  let collaborationXml = '';
  let collaborationDiXml = '';
  if (isSwimlane) {
    const lanesXml = layout.lanes
      .map(
        (lane) => `      <bpmn:lane id="${lane.id}" name="${escapeXml(lane.name)}">
${lane.elementIds.map((eid) => `        <bpmn:flowNodeRef>${id(eid)}</bpmn:flowNodeRef>`).join('\n')}
      </bpmn:lane>`
      )
      .join('\n');
    laneSetXml = `  <bpmn:laneSet id="LaneSet_1">\n${lanesXml}\n  </bpmn:laneSet>\n`;
    collaborationXml = `<bpmn:collaboration id="Collaboration_1">
    <bpmn:participant id="Participant_1" name="${processName}" processRef="${processId}" />
  </bpmn:collaboration>`;
    collaborationDiXml =
      [
        `    <bpmndi:BPMNShape id="Participant_1_di" bpmnElement="Participant_1" isHorizontal="true">
      <dc:Bounds x="${POOL_X}" y="${TOP_Y}" width="${layout.poolWidth}" height="${layout.poolHeight}" />
    </bpmndi:BPMNShape>`,
        ...layout.lanes.map(
          (lane) => `    <bpmndi:BPMNShape id="${lane.id}_di" bpmnElement="${lane.id}" isHorizontal="true">
      <dc:Bounds x="${POOL_X + LANE_HEADER}" y="${lane.y}" width="${layout.poolWidth - LANE_HEADER}" height="${lane.height}" />
    </bpmndi:BPMNShape>`
        ),
      ].join('\n') + '\n';
  }

  // Shapes (boundary events after their host so they render on top of it).
  const ordered = [
    ...data.elements.filter((e) => e.type !== 'boundaryTimerEvent'),
    ...data.elements.filter((e) => e.type === 'boundaryTimerEvent'),
  ];
  const shapesXml = ordered
    .map((el) => {
      const pos = positions.get(el.id);
      if (!pos) return '';
      const marker = el.type === 'exclusiveGateway' ? ' isMarkerVisible="true"' : '';
      // Task labels sit inside the box; events and gateways get an external label underneath.
      // Gateways put their question above (branches leave from the bottom); boundary timers to the right.
      let lx = Math.round(pos.x + pos.width / 2 - 50);
      let ly = Math.round(pos.y + pos.height + 6);
      if (el.type === 'exclusiveGateway' || el.type === 'parallelGateway') ly = Math.round(pos.y - 33);
      if (el.type === 'boundaryTimerEvent') {
        lx = Math.round(pos.x - 104);
        ly = Math.round(pos.y + pos.height - 4);
      }
      const label =
        isEventOrGateway(el.type) && el.name
          ? `\n      <bpmndi:BPMNLabel>\n        <dc:Bounds x="${lx}" y="${ly}" width="100" height="27" />\n      </bpmndi:BPMNLabel>`
          : '';
      return `    <bpmndi:BPMNShape id="${id(el.id)}_di" bpmnElement="${id(el.id)}"${marker}>
      <dc:Bounds x="${Math.round(pos.x)}" y="${Math.round(pos.y)}" width="${pos.width}" height="${pos.height}" />${label}
    </bpmndi:BPMNShape>`;
    })
    .filter(Boolean);

  const shapeBoxes = Array.from(positions.entries());
  let backIndex = 0;
  const edgesXml = data.flows
    .map((f) => {
      const s = positions.get(f.sourceRef);
      const t = positions.get(f.targetRef);
      if (!s || !t) return '';
      const isBack = layout.backEdges.has(f.id);
      const host = byId.get(f.sourceRef)?.attachedToRef;
      const obstacles = shapeBoxes
        .filter(([eid]) => eid !== f.sourceRef && eid !== f.targetRef && eid !== host)
        .map(([, p]) => p);
      const pts = routeEdge(s, t, byId.get(f.sourceRef)?.type || '', isBack, isBack ? backIndex++ : 0, obstacles);
      const lb = flowLabelBounds(pts);
      const label = f.condition
        ? `\n      <bpmndi:BPMNLabel>\n        <dc:Bounds x="${lb.x}" y="${lb.y}" width="70" height="14" />\n      </bpmndi:BPMNLabel>`
        : '';
      return `    <bpmndi:BPMNEdge id="${id(f.id)}_di" bpmnElement="${id(f.id)}">
${pts.map((p) => `      <di:waypoint x="${p.x}" y="${p.y}" />`).join('\n')}${label}
    </bpmndi:BPMNEdge>`;
    })
    .filter(Boolean);

  const planeElement = isSwimlane ? 'Collaboration_1' : processId;

  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  xmlns:camunda="http://camunda.org/schema/1.0/bpmn"
  xmlns:modeler="http://camunda.org/schema/modeler/1.0"
  id="Definitions_SOP2Flow_1"
  targetNamespace="http://bpmn.io/schema/bpmn"
  exporter="Flowles AI Modeler"
  exporterVersion="3.0.0"
  modeler:executionPlatform="Camunda Platform"
  modeler:executionPlatformVersion="7.21.0">
  ${collaborationXml}
  <bpmn:process id="${processId}" name="${processName}" isExecutable="true" camunda:historyTimeToLive="180">
${laneSetXml}${elementsXml.join('\n')}
${flowsXml.join('\n')}
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="${planeElement}">
${collaborationDiXml}${shapesXml.join('\n')}
${edgesXml.join('\n')}
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;
}
