"""PRD Module 5 — Structured BPMN generator + "Rumus Baca BPMN" semantic linter.

The LLM must never emit raw Camunda XML; it returns this strict Pydantic JSON
schema instead, which :mod:`flowles.services.bpmn_xml_compiler` compiles.
"""
from __future__ import annotations

import re
from typing import List, Literal, Optional
from pydantic import BaseModel, Field

BpmnNodeType = Literal[
    "startEvent",
    "endEvent",
    "intermediateCatchEvent",
    "userTask",
    "serviceTask",
    "exclusiveGateway",
    "parallelGateway",
    "boundaryTimerEvent",
    "boundaryErrorEvent",
]

FORBIDDEN_EVENT_LABELS = {"start", "mulai", "selesai", "end"}
_PASSIVE_HINT = re.compile(r"\b(di-|ter-|diterima|disetujui|ditolak|diajak|disampaikan)\b", re.IGNORECASE)
_ACTIVE_START = re.compile(
    r"^(mem|meny|meng|melakukan|verifikasi|proses|buat|kirim|terima|cek|periksa|ajukan|input|validasi)",
    re.IGNORECASE,
)
_APPROVAL_HINT = re.compile(r"setujui|persetujuan|approve|disetujui", re.IGNORECASE)


class BpmnFormField(BaseModel):
    field_id: str = Field(..., description="snake_case identifier, e.g. nik_pemohon")
    label: str = Field(..., description="Human readable label")
    field_type: Literal["string", "long", "boolean", "date", "enum"] = "string"
    required: bool = True
    is_pii: bool = Field(False, description="TRUE if field contains personal data under UU PDP")
    encryption_policy: Literal["NONE", "AES256_GCM_BLIND_INDEX"] = Field(
        "NONE",
        description="Must be AES256_GCM_BLIND_INDEX if is_pii is True",
    )


class BpmnNode(BaseModel):
    id: str = Field(..., description="Unique BPMN ID, e.g. StartEvent_1, Activity_VerifyDoc")
    bpmn_type: BpmnNodeType
    label: str = Field(..., description="Must follow Rumus Baca BPMN naming")
    lane_role: str = Field(..., description="Organisational role executing this node")
    attached_to_ref: Optional[str] = Field(None, description="Required for boundaryTimerEvent/boundaryErrorEvent")
    timer_duration_iso: Optional[str] = Field(None, description="ISO 8601 duration, e.g. PT48H")
    unexpected_event_rationale: Optional[str] = None
    form_fields: List[BpmnFormField] = Field(default_factory=list)


class BpmnSequenceFlow(BaseModel):
    id: str
    source_ref: str
    target_ref: str
    condition_expression: Optional[str] = Field(None, description="Label for gateway branches")


class BpmnProcessIntermediateSchema(BaseModel):
    process_id: str
    process_name: str
    industry_domain: Literal["telco", "campus", "hr_internal", "government"]
    lanes: List[str]
    nodes: List[BpmnNode]
    sequence_flows: List[BpmnSequenceFlow]


class LintViolation(BaseModel):
    id: str
    severity: Literal["error", "warning", "info"]
    message: str
    element_id: Optional[str] = None
    auto_fixable: bool = False


def lint(schema: BpmnProcessIntermediateSchema) -> List[LintViolation]:
    """Deterministic "Rumus Baca BPMN" semantic pass (PRD §4.5.2)."""
    issues: List[LintViolation] = []
    events = [n for n in schema.nodes if n.bpmn_type in ("startEvent", "endEvent", "intermediateCatchEvent", "boundaryTimerEvent", "boundaryErrorEvent")]
    tasks = [n for n in schema.nodes if n.bpmn_type in ("userTask", "serviceTask")]

    # Rule 1: forbidden event labels
    for n in events:
        if n.label.strip().lower() in FORBIDDEN_EVENT_LABELS:
            issues.append(
                LintViolation(
                    id=f"err_forbidden_label_{n.id}",
                    severity="error",
                    message=f'Label "{n.label}" dilarang. Peristiwa harus verba pasif sensorik.',
                    element_id=n.id,
                    auto_fixable=True,
                )
            )

    # Rule 2: events must be passive / sensory
    for n in events:
        if n.label and not _PASSIVE_HINT.search(n.label):
            issues.append(
                LintViolation(
                    id=f"warn_event_passive_{n.id}",
                    severity="warning",
                    message=f'Peristiwa "{n.label}" sebaiknya verba pasif sensorik (contoh: "Pengajuan Diterima").',
                    element_id=n.id,
                )
            )

    # Rule 3: tasks must start with active verb
    for n in tasks:
        if n.label and not _ACTIVE_START.match(n.label):
            issues.append(
                LintViolation(
                    id=f"warn_task_active_{n.id}",
                    severity="warning",
                    message=f'Tugas "{n.label}" sebaiknya diawali kata kerja aktif (contoh: "Memverifikasi Dokumen").',
                    element_id=n.id,
                )
            )

    # Rule 4: at least one boundary event on approval tasks
    has_approval = any(_APPROVAL_HINT.search(n.label or "") for n in tasks)
    has_boundary = any(n.bpmn_type in ("boundaryTimerEvent", "boundaryErrorEvent") for n in schema.nodes)
    if has_approval and not has_boundary:
        issues.append(
            LintViolation(
                id="warn_no_boundary_event",
                severity="warning",
                message="Tugas persetujuan sebaiknya memiliki boundaryTimerEvent / boundaryErrorEvent (SLA timeout / escalasi).",
                auto_fixable=False,
            )
        )

    return issues


def autocorrect(schema: BpmnProcessIntermediateSchema) -> tuple[BpmnProcessIntermediateSchema, List[LintViolation]]:
    """Deterministically rewrite labels that fail "Rumus Baca BPMN" (PRD §4.5.2 #5).

    Pure deterministic heuristic — no LLM caller exists.  Returns
    (corrected_schema, corrections_applied).  Caller decides whether to persist.
    """
    import copy

    fixed = copy.deepcopy(schema)
    corrections: List[LintViolation] = []

    for n in fixed.nodes:
        if n.bpmn_type in (
            "startEvent",
            "endEvent",
            "intermediateCatchEvent",
            "boundaryTimerEvent",
            "boundaryErrorEvent",
        ):
            if not n.label or n.label.strip().lower() in FORBIDDEN_EVENT_LABELS:
                old = n.label or "(kosong)"
                n.label = "Proses Dimulai" if n.bpmn_type == "startEvent" else "Proses Selesai"
                corrections.append(
                    LintViolation(
                        id=f"fix_label_{n.id}",
                        severity="info",
                        message=f"Label '{old}' diganti '{n.label}' (verba pasif sensorik).",
                        element_id=n.id,
                        auto_fixable=True,
                    )
                )
            elif not _PASSIVE_HINT.search(n.label):
                old = n.label
                n.label = f"{n.label} Diterima"
                corrections.append(
                    LintViolation(
                        id=f"fix_passive_{n.id}",
                        severity="info",
                        message=f"Label '{old}' ditambahi verba pasif -> '{n.label}'.",
                        element_id=n.id,
                        auto_fixable=True,
                    )
                )
        elif n.bpmn_type in ("userTask", "serviceTask"):
            if not n.label or not _ACTIVE_START.match(n.label):
                old = n.label or "(kosong)"
                n.label = f"Memproses {n.label}" if n.label else "Memproses Tugas"
                corrections.append(
                    LintViolation(
                        id=f"fix_active_{n.id}",
                        severity="info",
                        message=f"Label '{old}' ditambahi verba aktif -> '{n.label}'.",
                        element_id=n.id,
                        auto_fixable=True,
                    )
                )

    return fixed, corrections
