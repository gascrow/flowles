import time
from typing import Optional

from flowles.internal.db import Base, get_async_db_context
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import JSON, BigInteger, Column, Index, Text, delete, select
from sqlalchemy.ext.asyncio import AsyncSession

####################
# Compliance rules a user sets for their own SOPs (owner-only). The rule body is validated by the
# Next.js layer, which also checks that its source document exists in the user's reference library.
####################

MAX_RULES_PER_USER = 200


class ComplianceRule(Base):
    __tablename__ = 'compliance_rule'

    id = Column(Text, primary_key=True, unique=True)
    user_id = Column(Text, nullable=False)
    data = Column(JSON, nullable=False)
    created_at = Column(BigInteger, nullable=False)
    updated_at = Column(BigInteger, nullable=False)

    __table_args__ = (Index('compliance_rule_user_id_idx', 'user_id'),)


class ComplianceRuleModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    data: dict
    created_at: int
    updated_at: int


class ComplianceRuleItem(BaseModel):
    id: str = Field(min_length=4, max_length=60, pattern=r'^[A-Za-z0-9_-]+$')
    data: dict


class ComplianceRuleReplaceForm(BaseModel):
    rules: list[ComplianceRuleItem] = Field(default_factory=list, max_length=MAX_RULES_PER_USER)


def _now_ms() -> int:
    return int(time.time() * 1000)


class ComplianceRuleTable:
    async def list_by_user_id(self, user_id: str, db: Optional[AsyncSession] = None) -> list[ComplianceRuleModel]:
        async with get_async_db_context(db) as db:
            result = await db.execute(
                select(ComplianceRule).filter(ComplianceRule.user_id == user_id).order_by(ComplianceRule.created_at.asc())
            )
            return [ComplianceRuleModel.model_validate(row) for row in result.scalars().all()]

    async def replace_for_user(
        self, user_id: str, items: list[ComplianceRuleItem], db: Optional[AsyncSession] = None
    ) -> Optional[list[ComplianceRuleModel]]:
        """Replaces this user's rules with the given list; None if an id belongs to another user."""
        now = _now_ms()
        ids = [item.id for item in items]
        async with get_async_db_context(db) as db:
            if ids:
                taken = (
                    await db.execute(select(ComplianceRule).filter(ComplianceRule.id.in_(ids), ComplianceRule.user_id != user_id))
                ).scalars().first()
                if taken:
                    return None
            existing = {
                row.id: row
                for row in (await db.execute(select(ComplianceRule).filter(ComplianceRule.user_id == user_id))).scalars().all()
            }
            for row_id, row in existing.items():
                if row_id not in ids:
                    await db.delete(row)
            for item in items:
                row = existing.get(item.id)
                if row:
                    row.data = item.data
                    row.updated_at = now
                else:
                    db.add(ComplianceRule(id=item.id, user_id=user_id, data=item.data, created_at=now, updated_at=now))
            await db.commit()
        return await self.list_by_user_id(user_id)


ComplianceRules = ComplianceRuleTable()
