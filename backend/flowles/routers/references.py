import logging
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from flowles.constants import ERROR_MESSAGES
from flowles.internal.db import get_async_session
from flowles.models.references import (
    ReferenceForm,
    ReferenceListItem,
    ReferenceModel,
    References,
    ReferenceUpdateForm,
)
from flowles.utils.auth import get_verified_user
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

log = logging.getLogger(__name__)

router = APIRouter()

MAX_REFERENCES_PER_USER = 50

# Reference documents are private to their owner, like diagrams (no admin bypass).


async def get_owned_reference(id: str, user, db: AsyncSession) -> ReferenceModel:
    ref = await References.get_by_id(id, db=db)
    # 404 for both "missing" and "not yours" so other users' ids are not disclosed.
    if not ref or ref.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=ERROR_MESSAGES.NOT_FOUND)
    return ref


@router.get('/', response_model=list[ReferenceListItem])
async def list_references(user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    return await References.list_by_user_id(user.id, db=db)


@router.post('/create', response_model=ReferenceListItem)
async def create_reference(
    form_data: ReferenceForm,
    user=Depends(get_verified_user),
    db: AsyncSession = Depends(get_async_session),
):
    existing = await References.list_by_user_id(user.id, db=db)
    if len(existing) >= MAX_REFERENCES_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f'Maksimal {MAX_REFERENCES_PER_USER} dokumen referensi per akun.',
        )
    try:
        created = await References.insert(user.id, form_data.id or str(uuid4()), form_data, db=db)
    except IntegrityError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Reference id already exists.')
    return ReferenceListItem.model_validate(created)


@router.get('/{id}', response_model=ReferenceModel)
async def get_reference(id: str, user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    return await get_owned_reference(id, user, db)


@router.post('/{id}/update', response_model=ReferenceListItem)
async def rename_reference(
    id: str,
    form_data: ReferenceUpdateForm,
    user=Depends(get_verified_user),
    db: AsyncSession = Depends(get_async_session),
):
    await get_owned_reference(id, user, db)
    updated = await References.rename(id, form_data.title, db=db)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=ERROR_MESSAGES.NOT_FOUND)
    return ReferenceListItem.model_validate(updated)


@router.delete('/{id}/delete', response_model=bool)
async def delete_reference(id: str, user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    await get_owned_reference(id, user, db)
    return await References.delete_by_id(id, db=db)
