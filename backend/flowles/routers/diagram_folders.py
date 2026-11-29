from fastapi import APIRouter, Depends, HTTPException, status
from flowles.constants import ERROR_MESSAGES
from flowles.internal.db import get_async_session
from flowles.models.diagram_folders import (
    MAX_FOLDERS_PER_USER,
    DiagramFolderForm,
    DiagramFolderModel,
    DiagramFolders,
    DiagramFolderUpdateForm,
)
from flowles.utils.auth import get_verified_user
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter()

# Dashboard folders are private to their owner, like the diagrams in them.


async def get_owned_folder(id: str, user, db: AsyncSession) -> DiagramFolderModel:
    folder = await DiagramFolders.get_by_id(id, db=db)
    # 404 for both "missing" and "not yours" so other users' folder ids are not disclosed.
    if not folder or folder.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=ERROR_MESSAGES.NOT_FOUND)
    return folder


@router.get('/', response_model=list[DiagramFolderModel])
async def list_folders(user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    return await DiagramFolders.list_by_user_id(user.id, db=db)


@router.post('/create', response_model=DiagramFolderModel)
async def create_folder(form_data: DiagramFolderForm, user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    """Creates a folder with the dashboard's id; sending an existing id of yours updates it (safe to retry)."""
    if not await DiagramFolders.get_by_id(form_data.id, db=db) and await DiagramFolders.count_by_user_id(user.id, db=db) >= MAX_FOLDERS_PER_USER:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Batas jumlah folder tercapai.')
    folder = await DiagramFolders.upsert(user.id, form_data, db=db)
    if not folder:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Folder id already exists.')
    return folder


@router.post('/{id}/update', response_model=DiagramFolderModel)
async def update_folder(
    id: str, form_data: DiagramFolderUpdateForm, user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)
):
    await get_owned_folder(id, user, db)
    updated = await DiagramFolders.update_by_id(id, form_data, db=db)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=ERROR_MESSAGES.NOT_FOUND)
    return updated


@router.delete('/{id}/delete', response_model=bool)
async def delete_folder(id: str, user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    await get_owned_folder(id, user, db)
    return await DiagramFolders.delete_by_id(id, db=db)
