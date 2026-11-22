import logging
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from flowles.constants import ERROR_MESSAGES
from flowles.internal.db import get_async_session
from flowles.models.diagrams import (
    DiagramForm,
    DiagramListItem,
    DiagramModel,
    Diagrams,
    DiagramUpdateForm,
)
from flowles.utils.auth import get_verified_user
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

log = logging.getLogger(__name__)

router = APIRouter()

# Diagrams are private to their owner. Admins get no bypass on purpose (personal-data protection).


async def get_owned_diagram(id: str, user, db: AsyncSession) -> DiagramModel:
    diagram = await Diagrams.get_by_id(id, db=db)
    # 404 for both "missing" and "not yours" so ids of other users' diagrams are not disclosed.
    if not diagram or diagram.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=ERROR_MESSAGES.NOT_FOUND)
    return diagram


@router.get('/', response_model=list[DiagramListItem])
async def list_diagrams(user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    return await Diagrams.list_by_user_id(user.id, db=db)


@router.post('/create', response_model=DiagramModel)
async def create_diagram(
    form_data: DiagramForm,
    user=Depends(get_verified_user),
    db: AsyncSession = Depends(get_async_session),
):
    try:
        return await Diagrams.insert(user.id, form_data.id or str(uuid4()), form_data, db=db)
    except IntegrityError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Diagram id already exists.')


@router.get('/{id}', response_model=DiagramModel)
async def get_diagram(id: str, user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    return await get_owned_diagram(id, user, db)


@router.post('/{id}/update', response_model=DiagramModel)
async def update_diagram(
    id: str,
    form_data: DiagramUpdateForm,
    user=Depends(get_verified_user),
    db: AsyncSession = Depends(get_async_session),
):
    await get_owned_diagram(id, user, db)
    updated = await Diagrams.update_by_id(id, form_data, db=db)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=ERROR_MESSAGES.NOT_FOUND)
    return updated


@router.delete('/{id}/delete', response_model=bool)
async def delete_diagram(id: str, user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    await get_owned_diagram(id, user, db)
    return await Diagrams.delete_by_id(id, db=db)
