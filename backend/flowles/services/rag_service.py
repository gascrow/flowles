"""PRD Module 4 — Domain-clustered RAG service.

Stage 1: classify a sanitised SOP into an industry namespace.
Stage 2: filtered retrieval restricted to the detected domain plus
``general_bpmn_rules`` (no context bleeding across industries).
"""
from __future__ import annotations

import re
from typing import List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from flowles.internal.db import get_async_session
from flowles.models.sop import RagKnowledgeChunk

_DOMAINS = ("telco", "campus", "hr_internal", "government", "general_bpmn_rules")

_DOMAIN_KEYWORDS = {
    "telco": ("telco", "telekom", "selular", "pulsa", "paket data", "bts", "jaringan seluler"),
    "campus": ("kampus", "universitas", "mahasiswa", "dosen", "kampus", "akademik", "perkuliahan"),
    "hr_internal": ("hrd", "kepegawaian", "karyawan", "cuti", "gaji", "presensi", "pegawai"),
    "government": ("pemerintah", "instansi", "dinas", "kementerian", "apnip", "asn", "peraturan pemerintah"),
}


def route_domain(text: str) -> str:
    """Classify sanitised text into an industry namespace (default ``general_bpmn_rules``)."""
    low = (text or "").lower()
    for domain, keywords in _DOMAIN_KEYWORDS.items():
        if domain == "general_bpmn_rules":
            continue
        if any(kw in low for kw in keywords):
            return domain
    return "general_bpmn_rules"


async def retrieve(
    domain: str,
    query: str,
    limit: int = 5,
    db: AsyncSession | None = None,
) -> List[RagKnowledgeChunk]:
    """Retrieve knowledge chunks filtered to the detected domain (+ general BPMN rules)."""
    if db is None:
        async with get_async_session() as session:
            return await _retrieve(session, domain, query, limit)
    return await _retrieve(db, domain, query, limit)


async def _retrieve(db: AsyncSession, domain: str, query: str, limit: int) -> List[RagKnowledgeChunk]:
    stmt = (
        select(RagKnowledgeChunk)
        .where(
            (RagKnowledgeChunk.industry_domain == domain)
            | (RagKnowledgeChunk.industry_domain == "general_bpmn_rules")
        )
        .order_by(RagKnowledgeChunk.created_at.desc())
        .limit(limit)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())
