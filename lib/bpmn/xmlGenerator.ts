import { SOPProcessExtraction, ProcessElement, ProcessFlow } from '../types/process';

interface ElementPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  laneId?: string;
}

function escapeXml(unsafe: string): string {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getElementDimensions(type: string): { width: number; height: number } {
  switch (type) {
    case 'startEvent':
    case 'endEvent':
      return { width: 36, height: 36 };
    case 'exclusiveGateway':
      return { width: 50, height: 50 };
    case 'userTask':
    case 'serviceTask':
    default:
      return { width: 120, height: 80 };
  }
}

/**
 * Standard horizontal layout (single-pool)
 */
function calculateStandardLayout(
  elements: ProcessElement[],
  flows: ProcessFlow[]
): Map<string, ElementPosition> {
  const positions = new Map<string, ElementPosition>();
  const elementMap = new Map<string, ProcessElement>();
  elements.forEach((el) => elementMap.set(el.id, el));

  const outgoing = new Map<string, ProcessFlow[]>();
  elements.forEach((el) => outgoing.set(el.id, []));
  flows.forEach((flow) => outgoing.get(flow.sourceRef)?.push(flow));

  const startEl = elements.find((el) => el.type === 'startEvent') || elements[0];
  const baseX = 200;
  const mainY = 240;
  const branchY = 390;
  const stepX = 180;

  const visited = new Set<string>();
  let currentX = baseX;

  const place = (elId: string, x: number, yCenter: number) => {
    const el = elementMap.get(elId);
    if (!el) return;
    const { width, height } = getElementDimensions(el.type);
    positions.set(elId, { x, y: yCenter - height / 2, width, height });
    visited.add(elId);
  };

  let curr: ProcessElement | undefined = startEl;

  while (curr && !visited.has(curr.id)) {
    place(curr.id, currentX, mainY);
    const outFlows = outgoing.get(curr.id) || [];
    if (outFlows.length === 0) break;

    if (curr.type === 'exclusiveGateway' && outFlows.length > 1) {
      const mainFlow = outFlows[0];
      const altFlow = outFlows[1];
      currentX += stepX;

      const mainTarget = elementMap.get(mainFlow.targetRef);
      if (mainTarget && !visited.has(mainTarget.id)) {
        place(mainTarget.id, currentX, mainY);

        const altTarget = elementMap.get(altFlow.targetRef);
        if (altTarget && !visited.has(altTarget.id)) {
          place(altTarget.id, currentX, branchY);
          const altOut = outgoing.get(altTarget.id) || [];
          if (altOut.length > 0) {
            const nextAlt = elementMap.get(altOut[0].targetRef);
            if (nextAlt && !visited.has(nextAlt.id)) {
              place(nextAlt.id, currentX + stepX, branchY);
            }
          }
        }
        curr = mainTarget;
        currentX += stepX;
        continue;
      }
    }

    const nextFlow = outFlows[0];
    currentX += stepX;
    curr = elementMap.get(nextFlow.targetRef);
  }

  // Fallback for remaining nodes
  let fallbackX = currentX + 60;
  elements.forEach((el) => {
    if (!positions.has(el.id)) {
      const { width, height } = getElementDimensions(el.type);
      positions.set(el.id, {
        x: fallbackX,
        y: mainY - height / 2,
        width,
        height,
      });
      fallbackX += stepX;
    }
  });

  return positions;
}

/**
 * Multi-Lane Swimlane layout engine (Pasca-MVP)
 */
function calculateSwimlaneLayout(
  elements: ProcessElement[],
  flows: ProcessFlow[]
): {
  positions: Map<string, ElementPosition>;
  lanes: Array<{ id: string; name: string; y: number; height: number; elementIds: string[] }>;
  poolWidth: number;
  poolHeight: number;
} {
  const positions = new Map<string, ElementPosition>();
  const elementMap = new Map<string, ProcessElement>();
  elements.forEach((el) => elementMap.set(el.id, el));

  // Extract unique actors
  const actors = Array.from(
    new Set(elements.map((el) => el.actor || 'Pelaksana Proses'))
  );

  const laneHeight = 160;
  const laneHeaderWidth = 30;
  const startX = 240;
  const stepX = 180;
  const startY = 120;

  const laneMap = new Map<string, { id: string; name: string; y: number; height: number; elementIds: string[] }>();
  actors.forEach((actor, index) => {
    const laneId = `Lane_${index + 1}`;
    laneMap.set(actor, {
      id: laneId,
      name: actor,
      y: startY + index * laneHeight,
      height: laneHeight,
      elementIds: [],
    });
  });

  let currentX = startX;
  const visited = new Set<string>();

  elements.forEach((el) => {
    const actor = el.actor || 'Pelaksana Proses';
    const lane = laneMap.get(actor)!;
    lane.elementIds.push(el.id);

    const { width, height } = getElementDimensions(el.type);
    const centerY = lane.y + laneHeight / 2;

    positions.set(el.id, {
      x: currentX,
      y: centerY - height / 2,
      width,
      height,
      laneId: lane.id,
    });

    visited.add(el.id);
    currentX += stepX;
  });

  const poolWidth = Math.max(900, currentX + 120);
  const poolHeight = actors.length * laneHeight;

  return {
    positions,
    lanes: Array.from(laneMap.values()),
    poolWidth,
    poolHeight,
  };
}

/**
 * Generate standard or swimlane BPMN 2.0 XML
 */
export function generateBpmnXml(
  data: SOPProcessExtraction,
  options: { isSwimlane?: boolean } = {}
): string {
  const isSwimlane = Boolean(options.isSwimlane);
  const processId = 'Process_SOP2Flow_1';
  const processName = escapeXml(data.processName || 'Prosedur Operasional');

  let positions: Map<string, ElementPosition>;
  let swimlaneData: ReturnType<typeof calculateSwimlaneLayout> | null = null;

  if (isSwimlane) {
    swimlaneData = calculateSwimlaneLayout(data.elements, data.flows);
    positions = swimlaneData.positions;
  } else {
    positions = calculateStandardLayout(data.elements, data.flows);
  }

  const incomingFlows = new Map<string, string[]>();
  const outgoingFlows = new Map<string, string[]>();
  data.elements.forEach((el) => {
    incomingFlows.set(el.id, []);
    outgoingFlows.set(el.id, []);
  });
  data.flows.forEach((flow) => {
    outgoingFlows.get(flow.sourceRef)?.push(flow.id);
    incomingFlows.get(flow.targetRef)?.push(flow.id);
  });

  // Elements XML
  const elementsXml: string[] = [];
  data.elements.forEach((el) => {
    const elId = escapeXml(el.id);
    const elName = escapeXml(el.name);
    const inc = (incomingFlows.get(el.id) || [])
      .map((fid) => `    <bpmn:incoming>${escapeXml(fid)}</bpmn:incoming>`)
      .join('\n');
    const out = (outgoingFlows.get(el.id) || [])
      .map((fid) => `    <bpmn:outgoing>${escapeXml(fid)}</bpmn:outgoing>`)
      .join('\n');
    const flows = [inc, out].filter(Boolean).join('\n');

    switch (el.type) {
      case 'startEvent':
        elementsXml.push(`  <bpmn:startEvent id="${elId}" name="${elName}">\n${flows}\n  </bpmn:startEvent>`);
        break;
      case 'endEvent':
        elementsXml.push(`  <bpmn:endEvent id="${elId}" name="${elName}">\n${flows}\n  </bpmn:endEvent>`);
        break;
      case 'exclusiveGateway':
        elementsXml.push(`  <bpmn:exclusiveGateway id="${elId}" name="${elName}">\n${flows}\n  </bpmn:exclusiveGateway>`);
        break;
      case 'serviceTask':
        elementsXml.push(`  <bpmn:serviceTask id="${elId}" name="${elName}">\n${flows}\n  </bpmn:serviceTask>`);
        break;
      case 'boundaryTimerEvent':
      case 'boundaryErrorEvent': {
        const attached = escapeXml(el.attachedToRef || '');
        const eventDef =
          el.type === 'boundaryTimerEvent'
            ? `<bpmn:timerEventDefinition><bpmn:timeDuration>${escapeXml(el.timerDurationIso || 'PT48H')}</bpmn:timeDuration></bpmn:timerEventDefinition>`
            : `<bpmn:errorEventDefinition />`;
        elementsXml.push(`  <bpmn:boundaryEvent id="${elId}" name="${elName}" attachedToRef="${attached}">\n${flows}${eventDef}\n  </bpmn:boundaryEvent>`);
        break;
      }
      case 'userTask':
      default: {
        let formDataXml = '';
        if (el.formFields && el.formFields.length > 0) {
          const fieldsXml = el.formFields
            .map((f) => {
              const pii = f.is_pii
                ? `<camunda:property id="is_pii" value="true" /><camunda:property id="encryption_policy" value="${f.encryption_policy || 'NONE'}" />`
                : '';
              return `        <camunda:field id="${escapeXml(f.id)}" label="${escapeXml(f.label)}">${pii}</camunda:field>`;
            })
            .join('\n');
          formDataXml = `    <bpmn:extensionElements>\n      <camunda:formData>\n${fieldsXml}\n      </camunda:formData>\n    </bpmn:extensionElements>\n`;
        }
        elementsXml.push(`  <bpmn:userTask id="${elId}" name="${elName}">\n${flows}${formDataXml}  </bpmn:userTask>`);
        break;
      }
    }
  });

  // Flows XML
  const flowsXml: string[] = [];
  data.flows.forEach((flow) => {
    const fId = escapeXml(flow.id);
    const sRef = escapeXml(flow.sourceRef);
    const tRef = escapeXml(flow.targetRef);
    const condName = flow.condition ? ` name="${escapeXml(flow.condition)}"` : '';

    if (flow.condition) {
      flowsXml.push(`  <bpmn:sequenceFlow id="${fId}" sourceRef="${sRef}" targetRef="${tRef}"${condName}>
    <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">${escapeXml(flow.condition)}</bpmn:conditionExpression>
  </bpmn:sequenceFlow>`);
    } else {
      flowsXml.push(`  <bpmn:sequenceFlow id="${fId}" sourceRef="${sRef}" targetRef="${tRef}"${condName} />`);
    }
  });

  // LaneSet XML (if swimlane mode)
  let laneSetXml = '';
  let collaborationXml = '';
  let collaborationDiXml = '';

  if (isSwimlane && swimlaneData) {
    const laneElements = swimlaneData.lanes
      .map(
        (lane) => `      <bpmn:lane id="${lane.id}" name="${escapeXml(lane.name)}">
${lane.elementIds.map((eid) => `        <bpmn:flowNodeRef>${escapeXml(eid)}</bpmn:flowNodeRef>`).join('\n')}
      </bpmn:lane>`
      )
      .join('\n');

    laneSetXml = `  <bpmn:laneSet id="LaneSet_1">\n${laneElements}\n  </bpmn:laneSet>\n`;

    collaborationXml = `<bpmn:collaboration id="Collaboration_1">
    <bpmn:participant id="Participant_1" name="${processName}" processRef="${processId}" />
  </bpmn:collaboration>`;

    const poolShapes = [
      `    <bpmndi:BPMNShape id="Participant_1_di" bpmnElement="Participant_1" isHorizontal="true">
      <dc:Bounds x="140" y="120" width="${swimlaneData.poolWidth}" height="${swimlaneData.poolHeight}" />
    </bpmndi:BPMNShape>`,
      ...swimlaneData.lanes.map(
        (lane) => `    <bpmndi:BPMNShape id="${lane.id}_di" bpmnElement="${lane.id}" isHorizontal="true">
      <dc:Bounds x="170" y="${lane.y}" width="${swimlaneData!.poolWidth - 30}" height="${lane.height}" />
    </bpmndi:BPMNShape>`
      ),
    ].join('\n');

    collaborationDiXml = poolShapes + '\n';
  }

  // DI Shapes XML
  const shapesXml: string[] = [];
  data.elements.forEach((el) => {
    const pos = positions.get(el.id);
    if (!pos) return;
    const elId = escapeXml(el.id);
    const isMarker = el.type === 'exclusiveGateway' ? ' isMarkerVisible="true"' : '';
    shapesXml.push(`    <bpmndi:BPMNShape id="${elId}_di" bpmnElement="${elId}"${isMarker}>
      <dc:Bounds x="${Math.round(pos.x)}" y="${Math.round(pos.y)}" width="${pos.width}" height="${pos.height}" />
      <bpmndi:BPMNLabel>
        <dc:Bounds x="${Math.round(pos.x - 10)}" y="${Math.round(pos.y + pos.height + 6)}" width="${pos.width + 20}" height="14" />
      </bpmndi:BPMNLabel>
    </bpmndi:BPMNShape>`);
  });

  // DI Edges XML
  const edgesXml: string[] = [];
  data.flows.forEach((flow) => {
    const sPos = positions.get(flow.sourceRef);
    const tPos = positions.get(flow.targetRef);
    if (!sPos || !tPos) return;

    const fId = escapeXml(flow.id);
    const sCenterX = sPos.x + sPos.width / 2;
    const sCenterY = sPos.y + sPos.height / 2;
    const tCenterX = tPos.x + tPos.width / 2;
    const tCenterY = tPos.y + tPos.height / 2;

    const waypoints: { x: number; y: number }[] = [];

    if (Math.abs(sCenterY - tCenterY) < 15) {
      waypoints.push({ x: Math.round(sPos.x + sPos.width), y: Math.round(sCenterY) });
      waypoints.push({ x: Math.round(tPos.x), y: Math.round(tCenterY) });
    } else {
      waypoints.push({ x: Math.round(sPos.x + sPos.width), y: Math.round(sCenterY) });
      waypoints.push({ x: Math.round(sPos.x + sPos.width + 30), y: Math.round(sCenterY) });
      waypoints.push({ x: Math.round(sPos.x + sPos.width + 30), y: Math.round(tCenterY) });
      waypoints.push({ x: Math.round(tPos.x), y: Math.round(tCenterY) });
    }

    const waypointsXml = waypoints
      .map((wp) => `      <di:waypoint x="${wp.x}" y="${wp.y}" />`)
      .join('\n');

    const labelXml = flow.condition
      ? `\n      <bpmndi:BPMNLabel>
        <dc:Bounds x="${Math.round((waypoints[0].x + waypoints[1].x) / 2)}" y="${Math.round((waypoints[0].y + waypoints[1].y) / 2 - 16)}" width="60" height="14" />
      </bpmndi:BPMNLabel>`
      : '';

    edgesXml.push(`    <bpmndi:BPMNEdge id="${fId}_di" bpmnElement="${fId}">
${waypointsXml}${labelXml}
    </bpmndi:BPMNEdge>`);
  });

  const planeElement = isSwimlane ? 'Collaboration_1' : processId;

  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  xmlns:camunda="http://camunda.org/schema/1.0/bpmn"
  id="Definitions_SOP2Flow_1"
  targetNamespace="http://bpmn.io/schema/bpmn" 
  exporter="SOP2Flow AI Modeler" 
  exporterVersion="2.0.0">
  ${collaborationXml}
  <bpmn:process id="${processId}" name="${processName}" isExecutable="true">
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
