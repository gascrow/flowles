import time
from typing import Optional

from flowles.internal.db import Base, get_async_db_context
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import BigInteger, Column, Index, Integer, Text, delete, select
from sqlalchemy.ext.asyncio import AsyncSession

####################
# Reference documents (Flowles reference library, owner-only)
#
# Regulations, old SOPs, organisation structures or job lists a user uploads so the chat assistant and
# the diagram generator can cite them. The text is extracted by the frontend upload route; sections are
# searched per request, so only the full text is stored.
####################

MAX_REFERENCE_CHARS = 1_000_000


class Reference(Base):
    __tablename__ = 'reference_document'

    id = Column(Text, primary_key=True, unique=True)
    user_id = Column(Text, nullable=False)
    title = Column(Text, nullable=False)
    filename = Column(Text, nullable=True)
    kind = Column(Text, nullable=True)  # pdf, docx, txt, md
    size = Column(Integer, nullable=False, default=0)
    pages = Column(Integer, nullable=True)
    words = Column(Integer, nullable=False, default=0)
    text = Column(Text, nullable=False)
    created_at = Column(BigInteger, nullable=False)
    updated_at = Column(BigInteger, nullable=False)

    __table_args__ = (Index('reference_document_user_id_idx', 'user_id'),)


class ReferenceModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    filename: Optional[str] = None
    kind: Optional[str] = None
    size: int = 0
    pages: Optional[int] = None
    words: int = 0
    text: str
    created_at: int
    updated_at: int


class ReferenceListItem(BaseModel):
    """List rows omit the text."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    filename: Optional[str] = None
    kind: Optional[str] = None
    size: int = 0
    pages: Optional[int] = None
    words: int = 0
    created_at: int
    updated_at: int


class ReferenceForm(BaseModel):
    id: Optional[str] = Field(default=None, min_length=8, max_length=100, pattern=r'^[A-Za-z0-9_-]+$')
    title: str = Field(min_length=1, max_length=300)
    filename: Optional[str] = Field(default=None, max_length=300)
    kind: Optional[str] = Field(default=None, max_length=20)
    size: int = Field(default=0, ge=0)
    pages: Optional[int] = Field(default=None, ge=0)
    text: str = Field(min_length=1, max_length=MAX_REFERENCE_CHARS)


class ReferenceUpdateForm(BaseModel):
    title: str = Field(min_length=1, max_length=300)


def _now_ms() -> int:
    return int(time.time() * 1000)


class ReferenceTable:
    async def insert(self, user_id: str, id: str, form: ReferenceForm, db: Optional[AsyncSession] = None) -> ReferenceModel:
        now = _now_ms()
        async with get_async_db_context(db) as db:
            row = Reference(
                id=id,
                user_id=user_id,
                title=form.title,
                filename=form.filename,
                kind=form.kind,
                size=form.size,
                pages=form.pages,
                words=len(form.text.split()),
                text=form.text,
                created_at=now,
                updated_at=now,
            )
            db.add(row)
            await db.commit()
            await db.refresh(row)
            return ReferenceModel.model_validate(row)

    async def get_by_id(self, id: str, db: Optional[AsyncSession] = None) -> Optional[ReferenceModel]:
        async with get_async_db_context(db) as db:
            result = await db.execute(select(Reference).filter(Reference.id == id))
            row = result.scalars().first()
            return ReferenceModel.model_validate(row) if row else None

    async def list_by_user_id(self, user_id: str, db: Optional[AsyncSession] = None) -> list[ReferenceListItem]:
        async with get_async_db_context(db) as db:
            result = await db.execute(
                select(Reference).filter(Reference.user_id == user_id).order_by(Reference.updated_at.desc())
            )
            return [ReferenceListItem.model_validate(row) for row in result.scalars().all()]

    async def rename(self, id: str, title: str, db: Optional[AsyncSession] = None) -> Optional[ReferenceModel]:
        async with get_async_db_context(db) as db:
            result = await db.execute(select(Reference).filter(Reference.id == id))
            row = result.scalars().first()
            if not row:
                return None
            row.title = title
            row.updated_at = _now_ms()
            await db.commit()
            await db.refresh(row)
            return ReferenceModel.model_validate(row)

    async def delete_by_id(self, id: str, db: Optional[AsyncSession] = None) -> bool:
        async with get_async_db_context(db) as db:
            await db.execute(delete(Reference).filter(Reference.id == id))
            await db.commit()
            return True


References = ReferenceTable()
