import time
from typing import Optional

from flowles.internal.db import Base, get_async_db_context
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import BigInteger, Column, Index, Text, delete, select
from sqlalchemy.ext.asyncio import AsyncSession

####################
# Dashboard folders for diagrams (owner-only). Diagrams point at them through diagram.folder_id.
####################


class DiagramFolder(Base):
    __tablename__ = 'diagram_folder'

    id = Column(Text, primary_key=True, unique=True)
    user_id = Column(Text, nullable=False)
    team_id = Column(Text, nullable=True)
    parent_id = Column(Text, nullable=True)
    name = Column(Text, nullable=False)
    # Epoch milliseconds, the unit the dashboard uses.
    created_at = Column(BigInteger, nullable=False)
    updated_at = Column(BigInteger, nullable=False)

    __table_args__ = (Index('diagram_folder_user_id_idx', 'user_id'),)


class DiagramFolderModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    team_id: Optional[str] = None
    parent_id: Optional[str] = None
    name: str
    created_at: int
    updated_at: int


class DiagramFolderUpdateForm(BaseModel):
    team_id: Optional[str] = Field(default=None, max_length=200)
    parent_id: Optional[str] = Field(default=None, max_length=200)
    name: Optional[str] = Field(default=None, min_length=1, max_length=300)


class DiagramFolderForm(DiagramFolderUpdateForm):
    # The dashboard picks the id so a new folder shows at once and files can be moved into it right away.
    id: str = Field(min_length=4, max_length=100, pattern=r'^[A-Za-z0-9_-]+$')
    name: str = Field(min_length=1, max_length=300)
    created_at: Optional[int] = Field(default=None, ge=0)


MAX_FOLDERS_PER_USER = 2000


def _now_ms() -> int:
    return int(time.time() * 1000)


class DiagramFolderTable:
    async def upsert(self, user_id: str, form: DiagramFolderForm, db: Optional[AsyncSession] = None) -> Optional[DiagramFolderModel]:
        """Creates the folder, or updates it when this user already has one with that id; None if another user does."""
        now = _now_ms()
        async with get_async_db_context(db) as db:
            row = (await db.execute(select(DiagramFolder).filter(DiagramFolder.id == form.id))).scalars().first()
            if row and row.user_id != user_id:
                return None
            if not row:
                row = DiagramFolder(id=form.id, user_id=user_id, created_at=form.created_at or now, updated_at=now, name=form.name)
                db.add(row)
            row.name = form.name
            row.team_id = form.team_id
            row.parent_id = form.parent_id
            row.updated_at = now
            await db.commit()
            await db.refresh(row)
            return DiagramFolderModel.model_validate(row)

    async def get_by_id(self, id: str, db: Optional[AsyncSession] = None) -> Optional[DiagramFolderModel]:
        async with get_async_db_context(db) as db:
            row = (await db.execute(select(DiagramFolder).filter(DiagramFolder.id == id))).scalars().first()
            return DiagramFolderModel.model_validate(row) if row else None

    async def count_by_user_id(self, user_id: str, db: Optional[AsyncSession] = None) -> int:
        async with get_async_db_context(db) as db:
            rows = (await db.execute(select(DiagramFolder.id).filter(DiagramFolder.user_id == user_id))).all()
            return len(rows)

    async def list_by_user_id(self, user_id: str, db: Optional[AsyncSession] = None) -> list[DiagramFolderModel]:
        async with get_async_db_context(db) as db:
            result = await db.execute(
                select(DiagramFolder).filter(DiagramFolder.user_id == user_id).order_by(DiagramFolder.created_at.asc())
            )
            return [DiagramFolderModel.model_validate(row) for row in result.scalars().all()]

    async def update_by_id(self, id: str, form: DiagramFolderUpdateForm, db: Optional[AsyncSession] = None) -> Optional[DiagramFolderModel]:
        # exclude_unset so the client can move a folder to the top level (parent_id=null).
        data = form.model_dump(exclude_unset=True)
        if 'name' in data and data['name'] is None:
            del data['name']
        async with get_async_db_context(db) as db:
            row = (await db.execute(select(DiagramFolder).filter(DiagramFolder.id == id))).scalars().first()
            if not row:
                return None
            for key, value in data.items():
                setattr(row, key, value)
            row.updated_at = _now_ms()
            await db.commit()
            await db.refresh(row)
            return DiagramFolderModel.model_validate(row)

    async def delete_by_id(self, id: str, db: Optional[AsyncSession] = None) -> bool:
        async with get_async_db_context(db) as db:
            await db.execute(delete(DiagramFolder).filter(DiagramFolder.id == id))
            await db.commit()
            return True


DiagramFolders = DiagramFolderTable()
