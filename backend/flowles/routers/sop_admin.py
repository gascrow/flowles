"""PRD Module 1 — Admin dynamic LLM / API-key vault.

Endpoints (registered under ``/api/v1/admin``):
  * POST    /credentials            — encrypt + store an LLM provider API key
  * GET     /pipeline-config        — current per-stage provider/model mapping
  * PUT     /pipeline-config        — update one pipeline stage

Follows the Open WebUI router convention: bare ``APIRouter()``; the prefix is
applied at ``include_router`` in ``main.py``.  Admin routes reuse
``get_admin_user`` (the same dependency as ``GET /openai/config``).
"""
from __future__ import annotations

import logging
from typing import Any, List
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from flowles.core.crypto import encrypt_secret
from flowles.internal.db import get_async_session
from flowles.models.sop import LlmProviderCredential, PipelineComponentConfig
from flowles.services.ocr_pipeline import extract_text
from flowles.services.sop_pdp import store_protected_applicant_record
from flowles.utils.auth import get_admin_user
from pydantic import BaseModel

log = logging.getLogger(__name__)

router = APIRouter()

def reindex_on_embedding_change(old_provider: str | None, new_provider: str) -> None:
    """Stub: trigger background re-index when EMBEDDING provider changes.

    No job queue / embedding service exists yet, so this is a clear no-op that
    logs what *would* happen.  Replace with an actual background re-index job
    (e.g. Redis/celery task) once a task runner is wired.
    """
    if old_provider and old_provider != new_provider:
        log.info(
            "EMBEDDING provider changed %s -> %s; re-index not implemented "
            "(no job queue). Run re-index manually once a task runner is wired.",
            old_provider,
            new_provider,
        )


class CredentialsIn(BaseModel):
    provider_name: str
    raw_api_key: str


class CredentialsOut(BaseModel):
    provider_name: str
    masked_key_preview: str
    is_active: bool


class PipelineStageIn(BaseModel):
    component_stage: str
    selected_provider: str
    selected_model_name: str
    temperature: float = 0.1
    custom_system_prompt: str | None = None


class PipelineStageOut(BaseModel):
    component_stage: str
    selected_provider: str
    selected_model_name: str
    temperature: float
    custom_system_prompt: str | None = None


class ProtectedRecordIn(BaseModel):
    process_instance_id: str
    field_id: str
    plain_value: str


@router.post("/credentials", response_model=CredentialsOut, status_code=status.HTTP_201_CREATED)
async def store_credentials(
    form: CredentialsIn,
    db: AsyncSession = Depends(get_async_session),
    user=Depends(get_admin_user),
) -> CredentialsOut:
    """Encrypt an API key immediately and store only the ciphertext."""
    provider = (form.provider_name or "").strip().lower()
    if provider not in ("openai", "gemini"):
        raise HTTPException(status_code=400, detail="provider_name must be 'openai' or 'gemini'")
    key = (form.raw_api_key or "").strip()
    if not key:
        raise HTTPException(status_code=400, detail="raw_api_key is required")

    ciphertext, iv = encrypt_secret(key)
    preview = f"{key[:8]}...{key[-4:]}" if len(key) > 12 else "****"

    existing = (
        await db.execute(select(LlmProviderCredential).where(LlmProviderCredential.provider_name == provider))
    ).scalar_one_or_none()
    if existing:
        existing.encrypted_api_key = ciphertext
        existing.iv_nonce = iv
        existing.masked_key_preview = preview
        existing.is_active = True
    else:
        db.add(
            LlmProviderCredential(
                provider_name=provider,
                encrypted_api_key=ciphertext,
                iv_nonce=iv,
                masked_key_preview=preview,
            )
        )
    await db.commit()
    return CredentialsOut(provider_name=provider, masked_key_preview=preview, is_active=True)


@router.get("/pipeline-config", response_model=List[PipelineStageOut])
async def get_pipeline_config(
    db: AsyncSession = Depends(get_async_session),
    user=Depends(get_admin_user),
) -> List[PipelineStageOut]:
    """Return the current mapping for all pipeline stages."""
    rows = (await db.execute(select(PipelineComponentConfig))).scalars().all()
    return [
        PipelineStageOut(
            component_stage=r.component_stage,
            selected_provider=r.selected_provider,
            selected_model_name=r.selected_model_name,
            temperature=float(r.temperature),
            custom_system_prompt=r.custom_system_prompt,
        )
        for r in rows
    ]


@router.put("/pipeline-config", response_model=PipelineStageOut)
async def put_pipeline_config(
    form: PipelineStageIn,
    db: AsyncSession = Depends(get_async_session),
    user=Depends(get_admin_user),
) -> PipelineStageOut:
    """Upsert one pipeline stage (provider/model/temperature/prompt)."""
    valid_stages = {"OCR_VISION", "DOMAIN_ROUTER", "EMBEDDING", "BPMN_GENERATOR", "BPMN_LINTER"}
    if form.component_stage not in valid_stages:
        raise HTTPException(status_code=400, detail="unknown component_stage")

    existing = (
        await db.execute(select(PipelineComponentConfig).where(PipelineComponentConfig.component_stage == form.component_stage))
    ).scalar_one_or_none()
    old_provider = existing.selected_provider if existing else None
    payload: dict[str, Any] = {
        "selected_provider": form.selected_provider,
        "selected_model_name": form.selected_model_name,
        "temperature": form.temperature,
        "custom_system_prompt": form.custom_system_prompt,
    }
    if existing:
        for k, v in payload.items():
            setattr(existing, k, v)
    else:
        db.add(PipelineComponentConfig(component_stage=form.component_stage, **payload))
    await db.commit()

    if form.component_stage == "EMBEDDING":
        reindex_on_embedding_change(old_provider, form.selected_provider)

    return PipelineStageOut(
        component_stage=form.component_stage,
        selected_provider=form.selected_provider,
        selected_model_name=form.selected_model_name,
        temperature=form.temperature,
        custom_system_prompt=form.custom_system_prompt,
    )


@router.post("/protected-records", status_code=status.HTTP_201_CREATED)
async def store_protected_record(
    form: ProtectedRecordIn,
    db: AsyncSession = Depends(get_async_session),
    user=Depends(get_admin_user),
) -> dict:
    """Store a PII form-field value encrypted (Anti-DBA).  Never returns plaintext."""
    return await store_protected_applicant_record(
        db, form.process_instance_id, form.field_id, form.plain_value
    )


@router.post("/ocr")
async def ocr_endpoint(
    file: UploadFile = File(...),
) -> dict:
    """OCR an image or text-based PDF upload.  Returns extracted text."""
    content = await file.read()
    try:
        text = extract_text(content, file.content_type)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc))
    return {"text": text, "filename": file.filename}


class ModelsIn(BaseModel):
    provider_name: str
    raw_api_key: str


class ModelsOut(BaseModel):
    provider_name: str
    models: List[str]


@router.post("/models", response_model=ModelsOut)
async def list_models(form: ModelsIn) -> ModelsOut:
    """List available models for a provider + API key."""
    provider = (form.provider_name or "").strip().lower()
    key = (form.raw_api_key or "").strip()
    if provider not in ("openai", "gemini"):
        raise HTTPException(status_code=400, detail="provider_name must be 'openai' or 'gemini'")
    if not key:
        raise HTTPException(status_code=400, detail="raw_api_key is required")

    import httpx

    try:
        if provider == "openai":
            async with httpx.AsyncClient(timeout=15.0) as client:
                r = await client.get(
                    "https://api.openai.com/v1/models",
                    headers={"Authorization": f"Bearer {key}"},
                )
                if r.status_code >= 400:
                    raise HTTPException(status_code=r.status_code, detail=r.text or "OpenAI API error")
                data = r.json()
                models = sorted({m.get("id", "") for m in data.get("data", []) if m.get("id")})
        else:
            async with httpx.AsyncClient(timeout=15.0) as client:
                r = await client.get(
                    f"https://generativelanguage.googleapis.com/v1beta/models?key={key}",
                )
                if r.status_code >= 400:
                    raise HTTPException(status_code=r.status_code, detail=r.text or "Gemini API error")
                data = r.json()
                models = sorted(
                    {m.get("name", "").replace("models/", "") for m in data.get("models", []) if m.get("name")}
                )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Upstream provider error: {exc}")

    return ModelsOut(provider_name=provider, models=models)
