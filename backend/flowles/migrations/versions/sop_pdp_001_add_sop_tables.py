"""PRD Section 3 — SOP/PDP pipeline tables.

Creates llm_provider_credentials, pipeline_component_configs,
rag_knowledge_chunks (pgvector columns) and protected_applicant_records.

Revision ID: sop_pdp_001
Revises: d4c1a8e37b62
Create Date: 2026-11-13
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from pgvector.sqlalchemy import Vector

from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = 'sop_pdp_001'
down_revision = 'd4c1a8e37b62'
branch_labels = None
depends_on = None


def _table_exists(conn, name: str) -> bool:
    return sa.inspect(conn).has_table(name)


def upgrade() -> None:
    conn = op.get_bind()
    # SOP/PDP tables require PostgreSQL (pgvector, gen_random_uuid, extract(epoch)).
    # On SQLite they are skipped; login/auth does not depend on them.
    if conn.dialect.name != 'postgresql':
        return
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    if not _table_exists(conn, 'llm_provider_credentials'):
        op.create_table(
            'llm_provider_credentials',
            sa.Column('id', UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), nullable=False),
            sa.Column('provider_name', sa.Text(), nullable=False),
            sa.Column('encrypted_api_key', sa.Text(), nullable=False),
            sa.Column('iv_nonce', sa.Text(), nullable=False),
            sa.Column('masked_key_preview', sa.Text(), nullable=False),
            sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.text('true')),
            sa.Column('updated_at', sa.BigInteger(), nullable=False,
                      server_default=sa.text("extract(epoch from now()) * 1000")),
            sa.PrimaryKeyConstraint('id', name='llm_provider_credentials_pkey'),
            sa.UniqueConstraint('provider_name', name='llm_provider_credentials_provider_name_key'),
            sa.CheckConstraint("provider_name IN ('openai', 'gemini')",
                               name='llm_provider_credentials_provider_name_check'),
        )

    if not _table_exists(conn, 'pipeline_component_configs'):
        op.create_table(
            'pipeline_component_configs',
            sa.Column('component_stage', sa.Text(), nullable=False),
            sa.Column('selected_provider', sa.Text(), nullable=False),
            sa.Column('selected_model_name', sa.Text(), nullable=False),
            sa.Column('temperature', sa.BigInteger(), nullable=False, server_default=sa.text('1')),
            sa.Column('custom_system_prompt', sa.Text(), nullable=True),
            sa.Column('updated_at', sa.BigInteger(), nullable=False,
                      server_default=sa.text("extract(epoch from now()) * 1000")),
            sa.PrimaryKeyConstraint('component_stage', name='pipeline_component_configs_pkey'),
            sa.CheckConstraint("component_stage IN ('OCR_VISION', 'DOMAIN_ROUTER', 'EMBEDDING', 'BPMN_GENERATOR', 'BPMN_LINTER')",
                               name='pipeline_component_configs_stage_check'),
            sa.CheckConstraint("selected_provider IN ('tesseract_only', 'hybrid_gemini', 'hybrid_openai', 'openai', 'gemini')",
                               name='pipeline_component_configs_provider_check'),
        )

    if not _table_exists(conn, 'rag_knowledge_chunks'):
        op.create_table(
            'rag_knowledge_chunks',
            sa.Column('id', UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), nullable=False),
            sa.Column('industry_domain', sa.Text(), nullable=False),
            sa.Column('title', sa.Text(), nullable=False),
            sa.Column('sanitized_content', sa.Text(), nullable=False),
            sa.Column('unexpected_event_patterns', JSONB(), nullable=True),
            sa.Column('embedding_openai', Vector(1536), nullable=True),
            sa.Column('embedding_gemini', Vector(768), nullable=True),
            sa.Column('created_at', sa.BigInteger(), nullable=False,
                      server_default=sa.text("extract(epoch from now()) * 1000")),
            sa.PrimaryKeyConstraint('id', name='rag_knowledge_chunks_pkey'),
            sa.CheckConstraint("industry_domain IN ('telco', 'campus', 'hr_internal', 'government', 'general_bpmn_rules')",
                               name='rag_knowledge_chunks_domain_check'),
        )
        op.create_index('idx_rag_domain', 'rag_knowledge_chunks', ['industry_domain'])

    if not _table_exists(conn, 'protected_applicant_records'):
        op.create_table(
            'protected_applicant_records',
            sa.Column('id', UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), nullable=False),
            sa.Column('process_instance_id', sa.Text(), nullable=False),
            sa.Column('field_id', sa.Text(), nullable=False),
            sa.Column('encrypted_value', sa.Text(), nullable=False),
            sa.Column('iv_nonce', sa.Text(), nullable=False),
            sa.Column('blind_index_hmac', sa.Text(), nullable=False),
            sa.Column('created_at', sa.BigInteger(), nullable=False,
                      server_default=sa.text("extract(epoch from now()) * 1000")),
            sa.PrimaryKeyConstraint('id', name='protected_applicant_records_pkey'),
        )
        op.create_index('idx_blind_index', 'protected_applicant_records',
                        ['field_id', 'blind_index_hmac'])


def downgrade() -> None:
    conn = op.get_bind()
    op.drop_index('idx_blind_index', table_name='protected_applicant_records', if_exists=True)
    op.drop_index('idx_rag_domain', table_name='rag_knowledge_chunks', if_exists=True)
    for table in ('protected_applicant_records', 'rag_knowledge_chunks',
                  'pipeline_component_configs', 'llm_provider_credentials'):
        if _table_exists(conn, table):
            op.drop_table(table)
