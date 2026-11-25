import time
from typing import Optional

from flowles.internal.db import Base, get_async_db_context
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import JSON, BigInteger, Boolean, Column, Index, Integer, Text, delete, select
from sqlalchemy.ext.asyncio import AsyncSession

####################
# Diagram DB Schema (SOP2Flow BPMN files, owner-only)
####################


class Diagram(Base):
    __tablename__ = 'diagram'

    id = Column(Text, primary_key=True, unique=True)
    user_id = Column(Text, nullable=False)

    # Team and folder ids live in the dashboard (browser) for now; stored as opaque strings.
    team_id = Column(Text, nullable=True)
    folder_id = Column(Text, nullable=True)

    title = Column(Text, nullable=False)
    description = Column(Text, nullable=True)
    content = Column(Text, nullable=True)  # SOP narrative
    xml = Column(Text, nullable=True)  # BPMN 2.0 XML
    process = Column(JSON, nullable=True)  # SOPProcessExtraction JSON
    chat = Column(JSON, nullable=True)  # chat messages of the editor session that made this diagram

    status = Column(Text, nullable=False, default='draft')
    category = Column(Text, nullable=True)
    elements_count = Column(Integer, nullable=False, default=0)
    is_starred = Column(Boolean, nullable=False, default=False)
    is_archived = Column(Boolean, nullable=False, default=False)
    deleted_at = Column(BigInteger, nullable=True)  # soft delete (trash)

    # Epoch milliseconds, the unit the dashboard uses.
    created_at = Column(BigInteger, nullable=False)
    updated_at = Column(BigInteger, nullable=False)

    __table_args__ = (Index('diagram_user_id_idx', 'user_id'),)


class DiagramModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    team_id: Optional[str] = None
    folder_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    content: Optional[str] = None
    xml: Optional[str] = None
    process: Optional[dict] = None
    chat: Optional[list] = None
    status: str = 'draft'
    category: Optional[str] = None
    elements_count: int = 0
    is_starred: bool = False
    is_archived: bool = False
    deleted_at: Optional[int] = None
    created_at: int
    updated_at: int


####################
# Forms
####################

STATUSES = ('draft', 'completed', 'verified')
MAX_XML_CHARS = 5_000_000
MAX_TEXT_CHARS = 1_000_000
MAX_CHAT_MESSAGES = 500


class DiagramUpdateForm(BaseModel):
    team_id: Optional[str] = Field(default=None, max_length=200)
    folder_id: Optional[str] = Field(default=None, max_length=200)
    title: Optional[str] = Field(default=None, min_length=1, max_length=500)
    description: Optional[str] = Field(default=None, max_length=MAX_TEXT_CHARS)
    content: Optional[str] = Field(default=None, max_length=MAX_TEXT_CHARS)
    xml: Optional[str] = Field(default=None, max_length=MAX_XML_CHARS)
    process: Optional[dict] = None
    chat: Optional[list[dict]] = Field(default=None, max_length=MAX_CHAT_MESSAGES)
    status: Optional[str] = Field(default=None, pattern='^(draft|completed|verified)$')
    category: Optional[str] = Field(default=None, max_length=200)
    elements_count: Optional[int] = Field(default=None, ge=0)
    is_starred: Optional[bool] = None
    is_archived: Optional[bool] = None
    deleted_at: Optional[int] = None


class DiagramForm(DiagramUpdateForm):
    # Client may pick the id (UUID) so the dashboard can show the file before the request returns.
    id: Optional[str] = Field(default=None, min_length=8, max_length=100, pattern=r'^[A-Za-z0-9_-]+$')
    title: str = Field(min_length=1, max_length=500)
    created_at: Optional[int] = Field(default=None, ge=0)


class DiagramListItem(BaseModel):
    """List rows omit xml/process/content to keep the dashboard payload small."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    team_id: Optional[str] = None
    folder_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    status: str
    category: Optional[str] = None
    elements_count: int
    is_starred: bool
    is_archived: bool
    deleted_at: Optional[int] = None
    has_diagram: bool = False
    created_at: int
    updated_at: int


def _now_ms() -> int:
    return int(time.time() * 1000)


class DiagramTable:
    async def insert(self, user_id: str, id: str, form: DiagramForm, db: Optional[AsyncSession] = None) -> DiagramModel:
        now = _now_ms()
        data = form.model_dump(exclude={'id', 'created_at'}, exclude_none=True)
        async with get_async_db_context(db) as db:
            row = Diagram(
                id=id,
                user_id=user_id,
                created_at=form.created_at or now,
                updated_at=now,
                **data,
            )
            db.add(row)
            await db.commit()
            await db.refresh(row)
            return DiagramModel.model_validate(row)

    async def get_by_id(self, id: str, db: Optional[AsyncSession] = None) -> Optional[DiagramModel]:
        async with get_async_db_context(db) as db:
            result = await db.execute(select(Diagram).filter(Diagram.id == id))
            row = result.scalars().first()
            return DiagramModel.model_validate(row) if row else None

    async def list_by_user_id(self, user_id: str, db: Optional[AsyncSession] = None) -> list[DiagramListItem]:
        async with get_async_db_context(db) as db:
            result = await db.execute(
                select(Diagram).filter(Diagram.user_id == user_id).order_by(Diagram.updated_at.desc())
            )
            return [
                DiagramListItem.model_validate(row).model_copy(update={'has_diagram': bool(row.xml)})
                for row in result.scalars().all()
            ]

    async def update_by_id(
        self, id: str, form: DiagramUpdateForm, db: Optional[AsyncSession] = None
    ) -> Optional[DiagramModel]:
        # exclude_unset so the client can clear a field (e.g. folder_id=null, deleted_at=null).
        data = form.model_dump(exclude_unset=True)
        if 'title' in data and data['title'] is None:
            del data['title']
        async with get_async_db_context(db) as db:
            result = await db.execute(select(Diagram).filter(Diagram.id == id))
            row = result.scalars().first()
            if not row:
                return None
            for key, value in data.items():
                setattr(row, key, value)
            row.updated_at = _now_ms()
            await db.commit()
            await db.refresh(row)
            return DiagramModel.model_validate(row)

    async def delete_by_id(self, id: str, db: Optional[AsyncSession] = None) -> bool:
        async with get_async_db_context(db) as db:
            await db.execute(delete(Diagram).filter(Diagram.id == id))
            await db.commit()
            return True


Diagrams = DiagramTable()
