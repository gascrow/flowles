"""PRD Section 3 — PostgreSQL schema for SOP-to-BPMN pipeline.

Extends the shared SQLAlchemy ``Base`` from :mod:`flowles.internal.db`.
Tables:
  * llm_provider_credentials   — encrypted API key vault
  * pipeline_component_configs — dynamic per-stage provider/model routing
  * rag_knowledge_chunks       — domain-clustered vector store
  * protected_applicant_records — anti-DBA PDP storage (AES-256-GCM + blind index)
"""
from __future__ import annotations

from sqlalchemy import BigInteger, Boolean, CheckConstraint, Column, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.sql import func

from flowles.internal.db import Base


class LlmProviderCredential(Base):
    __tablename__ = "llm_provider_credentials"

    id = Column(UUID(as_uuid=True), primary_key=True, server_default=func.gen_random_uuid())
    provider_name = Column(Text, nullable=False, unique=True)
    encrypted_api_key = Column(Text, nullable=False)
    iv_nonce = Column(Text, nullable=False)
    masked_key_preview = Column(Text, nullable=False)
    is_active = Column(Boolean, nullable=False, server_default="true")
    updated_at = Column(BigInteger, nullable=False, server_default=func.extract('epoch', func.now()) * 1000)

    __table_args__ = (
        CheckConstraint(
            "provider_name IN ('openai', 'gemini')",
            name="llm_provider_credentials_provider_name_check",
        ),
    )


class PipelineComponentConfig(Base):
    __tablename__ = "pipeline_component_configs"

    component_stage = Column(Text, primary_key=True)
    selected_provider = Column(Text, nullable=False)
    selected_model_name = Column(Text, nullable=False)
    temperature = Column(BigInteger, nullable=False, server_default="1")
    custom_system_prompt = Column(Text, nullable=True)
    updated_at = Column(BigInteger, nullable=False, server_default=func.extract('epoch', func.now()) * 1000)

    __table_args__ = (
        CheckConstraint(
            "component_stage IN ('OCR_VISION', 'DOMAIN_ROUTER', 'EMBEDDING', 'BPMN_GENERATOR', 'BPMN_LINTER')",
            name="pipeline_component_configs_stage_check",
        ),
        CheckConstraint(
            "selected_provider IN ('tesseract_only', 'hybrid_gemini', 'hybrid_openai', 'openai', 'gemini')",
            name="pipeline_component_configs_provider_check",
        ),
    )


class RagKnowledgeChunk(Base):
    __tablename__ = "rag_knowledge_chunks"

    id = Column(UUID(as_uuid=True), primary_key=True, server_default=func.gen_random_uuid())
    industry_domain = Column(Text, nullable=False)
    title = Column(Text, nullable=False)
    sanitized_content = Column(Text, nullable=False)
    unexpected_event_patterns = Column(JSONB, nullable=True)
    embedding_openai = Column(Text, nullable=True)   # pgvector column typed at migration
    embedding_gemini = Column(Text, nullable=True)   # pgvector column typed at migration
    created_at = Column(BigInteger, nullable=False, server_default=func.extract('epoch', func.now()) * 1000)

    __table_args__ = (
        CheckConstraint(
            "industry_domain IN ('telco', 'campus', 'hr_internal', 'government', 'general_bpmn_rules')",
            name="rag_knowledge_chunks_domain_check",
        ),
    )


class ProtectedApplicantRecord(Base):
    __tablename__ = "protected_applicant_records"

    id = Column(UUID(as_uuid=True), primary_key=True, server_default=func.gen_random_uuid())
    process_instance_id = Column(Text, nullable=False)
    field_id = Column(Text, nullable=False)
    encrypted_value = Column(Text, nullable=False)
    iv_nonce = Column(Text, nullable=False)
    blind_index_hmac = Column(Text, nullable=False)
    created_at = Column(BigInteger, nullable=False, server_default=func.extract('epoch', func.now()) * 1000)

    __table_args__ = (
        CheckConstraint(
            "process_instance_id IS NOT NULL AND field_id IS NOT NULL",
            name="protected_applicant_records_not_null_check",
        ),
    )
