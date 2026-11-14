"""PRD Module 6 — Deterministic Camunda BPMN 2.0 XML compiler.

Compiles a validated :class:`flowles.services.bpmn_orchestrator.BpmnProcessIntermediateSchema`
into executable Camunda 7 / AlurKerja-compatible BPMN 2.0 XML.  The LLM never
emits XML; it only produces the structured schema.
"""
from __future__ import annotations

from xml.sax.saxutils import escape, quoteattr

from flowles.services.bpmn_orchestrator import (
    BpmnProcessIntermediateSchema,
    autocorrect,
    lint,
)

_BPMN = "http://www.omg.org/spec/BPMN/20100524/MODEL"
_BPMNDI = "http://www.omg.org/spec/BPMN/20100524/DI"
_DC = "http://www.omg.org/spec/DD/20100524/DC"
_DI = "http://www.omg.org/spec/DD/20100524/DI"
_CAMUNDA = "http://camunda.org/schema/1.0/bpmn"
_XSI = "http://www.w3.org/2001/XMLSchema-instance"

_START_X = 240
_STEP_X = 180
_LANE_H = 160
_LANE_HEADER_W = 30


def _dims(bpmn_type: str) -> tuple[int, int]:
    if bpmn_type in ("startEvent", "endEvent"):
        return 36, 36
    if bpmn_type == "exclusiveGateway":
        return 50, 50
    return 120, 80  # userTask / serviceTask / boundary events


def _layout(schema: BpmnProcessIntermediateSchema):
    """Layered horizontal swimlane layout.  Returns (positions, lanes, pool_w, pool_h)."""
    actors = list(dict.fromkeys((n.lane_role or "Pelaksana Proses") for n in schema.nodes))
    lane_of: dict[str, dict] = {}
    for i, actor in enumerate(actors):
        lane_of[actor] = {
            "id": f"Lane_{i+1}",
            "name": actor,
            "y": 120 + i * _LANE_H,
            "height": _LANE_H,
            "element_ids": [],
        }

    positions: dict[str, dict] = {}
    x_by_lane: dict[str, int] = {actor: _START_X for actor in actors}
    for n in schema.nodes:
        lane = lane_of[n.lane_role]
        lane["element_ids"].append(n.id)
        w, h = _dims(n.bpmn_type)
        cy = lane["y"] + lane["height"] / 2
        positions[n.id] = {
            "x": x_by_lane[n.lane_role],
            "y": cy - h / 2,
            "w": w,
            "h": h,
            "lane_id": lane["id"],
        }
        x_by_lane[n.lane_role] += _STEP_X

    pool_w = max(900, max(x_by_lane.values()) + 120)
    pool_h = len(actors) * _LANE_H
    return positions, list(lane_of.values()), pool_w, pool_h


def _flow_refs(nodes, flows):
    inc: dict[str, list[str]] = {n.id: [] for n in nodes}
    out: dict[str, list[str]] = {n.id: [] for n in nodes}
    for f in flows:
        out.setdefault(f.source_ref, []).append(f.id)
        inc.setdefault(f.target_ref, []).append(f.id)
    return inc, out


def _element_xml(node, inc, out) -> str:
    nid = quoteattr(node.id)
    name = quoteattr(node.label)
    incoming = "\n".join(f"    <bpmn:incoming>{escape(fid)}</bpmn:incoming>" for fid in inc.get(node.id, []))
    outgoing = "\n".join(f"    <bpmn:outgoing>{escape(fid)}</bpmn:outgoing>" for fid in out.get(node.id, []))
    flows = "\n".join(x for x in (incoming, outgoing) if x)

    if node.bpmn_type == "startEvent":
        tag = "bpmn:startEvent"
    elif node.bpmn_type == "endEvent":
        tag = "bpmn:endEvent"
    elif node.bpmn_type == "exclusiveGateway":
        tag = "bpmn:exclusiveGateway"
    elif node.bpmn_type == "serviceTask":
        tag = "bpmn:serviceTask"
    elif node.bpmn_type in ("boundaryTimerEvent", "boundaryErrorEvent"):
        attached = quoteattr(node.attached_to_ref or "")
        if node.bpmn_type == "boundaryTimerEvent":
            evdef = f'<bpmn:timerEventDefinition><bpmn:timeDuration>{escape(node.timer_duration_iso or "PT48H")}</bpmn:timeDuration></bpmn:timerEventDefinition>'
        else:
            evdef = "<bpmn:errorEventDefinition />"
        return (
            f'  <bpmn:boundaryEvent id={nid} name={name} attachedToRef={attached}>\n'
            f"{flows}\n{evdef}\n  </bpmn:boundaryEvent>"
        )
    else:
        tag = "bpmn:userTask"
        form_data = ""
        if node.form_fields:
            fields = []
            for fld in node.form_fields:
                pii = ""
                if fld.is_pii:
                    pii = (
                        '<camunda:property id="is_pii" value="true" />'
                        f'<camunda:property id="encryption_policy" value="{fld.encryption_policy}" />'
                    )
                fields.append(
                    f'        <camunda:field id={quoteattr(fld.field_id)} label={quoteattr(fld.label)}>{pii}</camunda:field>'
                )
            form_data = (
                "    <bpmn:extensionElements>\n"
                "      <camunda:formData>\n"
                + "\n".join(fields)
                + "\n      </camunda:formData>\n"
                "    </bpmn:extensionElements>\n"
            )
        return (
            f'  <{tag} id={nid} name={name}>\n{flows}\n{form_data}  </{tag}>'
        )

    return f'  <{tag} id={nid} name={name}>\n{flows}\n  </{tag}>'


def _flow_xml(f) -> str:
    fid = quoteattr(f.id)
    src = quoteattr(f.source_ref)
    tgt = quoteattr(f.target_ref)
    if f.condition_expression:
        cond = escape(f.condition_expression)
        return (
            f'  <bpmn:sequenceFlow id={fid} sourceRef={src} targetRef={tgt} name={quoteattr(f.condition_expression)}>\n'
            f'    <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">{cond}</bpmn:conditionExpression>\n'
            "  </bpmn:sequenceFlow>"
        )
    return f'  <bpmn:sequenceFlow id={fid} sourceRef={src} targetRef={tgt} />'


def compile_xml(schema: BpmnProcessIntermediateSchema) -> str:
    positions, lanes, pool_w, pool_h = _layout(schema)
    inc, out = _flow_refs(schema.nodes, schema.sequence_flows)

    elements_xml = "\n".join(_element_xml(n, inc, out) for n in schema.nodes)
    flows_xml = "\n".join(_flow_xml(f) for f in schema.sequence_flows)

    lane_elements = "\n".join(
        f'      <bpmn:lane id={quoteattr(lane["id"])} name={quoteattr(lane["name"])}>\n'
        + "\n".join(f'        <bpmn:flowNodeRef>{escape(eid)}</bpmn:flowNodeRef>' for eid in lane["element_ids"])
        + "\n      </bpmn:lane>"
        for lane in lanes
    )

    lane_set = f"  <bpmn:laneSet id=\"LaneSet_1\">\n{lane_elements}\n  </bpmn:laneSet>\n"

    collaboration = (
        f'<bpmn:collaboration id="Collaboration_1">\n'
        f'    <bpmn:participant id="Participant_1" name={quoteattr(schema.process_name)} processRef="Process_1" />\n'
        f"  </bpmn:collaboration>"
    )

    pool_shape = (
        f'    <bpmndi:BPMNShape id="Participant_1_di" bpmnElement="Participant_1" isHorizontal="true">\n'
        f'      <dc:Bounds x="140" y="120" width="{pool_w}" height="{pool_h}" />\n'
        f"    </bpmndi:BPMNShape>"
    )
    lane_shapes = "\n".join(
        f'    <bpmndi:BPMNShape id="{lane["id"]}_di" bpmnElement={quoteattr(lane["id"])} isHorizontal="true">\n'
        f'      <dc:Bounds x="170" y="{lane["y"]}" width="{pool_w - _LANE_HEADER_W}" height="{lane["height"]}" />\n'
        f"    </bpmndi:BPMNShape>"
        for lane in lanes
    )

    shapes_xml: list[str] = []
    edges_xml: list[str] = []
    for n in schema.nodes:
        p = positions[n.id]
        shapes_xml.append(
            f'    <bpmndi:BPMNShape id="{n.id}_di" bpmnElement={quoteattr(n.id)}>\n'
            f'      <dc:Bounds x="{p["x"]}" y="{p["y"]}" width="{p["w"]}" height="{p["h"]}" />\n'
            f'      <bpmndi:BPMNLabel>\n'
            f'        <dc:Bounds x="{p["x"] - 10}" y="{p["y"] + p["h"] + 6}" width="{p["w"] + 20}" height="14" />\n'
            f"      </bpmndi:BPMNLabel>\n"
            f"    </bpmndi:BPMNShape>"
        )

    for f in schema.sequence_flows:
        sp = positions.get(f.source_ref)
        tp = positions.get(f.target_ref)
        if not sp or not tp:
            continue
        sx = sp["x"] + sp["w"] / 2
        sy = sp["y"] + sp["h"] / 2
        tx = tp["x"] + tp["w"] / 2
        ty = tp["y"] + tp["h"] / 2
        if abs(sy - ty) < 15:
            wps = [(sp["x"] + sp["w"], sy), (tp["x"], ty)]
        else:
            wps = [
                (sp["x"] + sp["w"], sy),
                (sp["x"] + sp["w"] + 30, sy),
                (sp["x"] + sp["w"] + 30, ty),
                (tp["x"], ty),
            ]
        wp_xml = "\n".join(f'      <di:waypoint x="{wx}" y="{wy}" />' for wx, wy in wps)
        edges_xml.append(
            f'    <bpmndi:BPMNEdge id="{f.id}_di" bpmnElement={quoteattr(f.id)}>\n{wp_xml}\n    </bpmndi:BPMNEdge>'
        )

    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<bpmn:definitions '
        f'xmlns:xsi={quoteattr(_XSI)} '
        f'xmlns:bpmn={quoteattr(_BPMN)} '
        f'xmlns:bpmndi={quoteattr(_BPMNDI)} '
        f'xmlns:dc={quoteattr(_DC)} '
        f'xmlns:di={quoteattr(_DI)} '
        f'xmlns:camunda={quoteattr(_CAMUNDA)} '
        f'id="Definitions_SOP2Flow_1" '
        f'targetNamespace="http://bpmn.io/schema/bpmn" '
        f'exporter="SOP2Flow AI Modeler" '
        f'exporterVersion="2.0.0">\n'
        f"{collaboration}\n"
        f'  <bpmn:process id="Process_1" name={quoteattr(schema.process_name)} isExecutable="true">\n'
        f"{lane_set}{elements_xml}\n{flows_xml}\n"
        f"  </bpmn:process>\n"
        f'<bpmndi:BPMNDiagram id="BPMNDiagram_1">\n'
        f'  <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">\n'
        f"{pool_shape}\n{lane_shapes}\n"
        + "\n".join(shapes_xml)
        + "\n"
        + "\n".join(edges_xml)
        + "\n"
        f"  </bpmndi:BPMNPlane>\n"
        f"</bpmndi:BPMNDiagram>\n"
        f"</bpmn:definitions>"
    )


def compile_process(
    schema: BpmnProcessIntermediateSchema,
    auto_correct: bool = True,
) -> tuple[str, list]:
    """Gateway between schema production and XML compilation (PRD Module 5).

    Runs the deterministic "Rumus Baca BPMN" semantic linter, optionally
    auto-corrects violations, then compiles to Camunda 2.0 XML.

    Returns ``(xml_string, violations)``.
    """
    issues = lint(schema)
    if auto_correct:
        schema, _corrections = autocorrect(schema)
        issues = lint(schema)  # re-lint after correction
    return compile_xml(schema), issues
