from fastapi import APIRouter, Depends, HTTPException, status
from flowles.internal.db import get_async_session
from flowles.models.compliance_rules import ComplianceRuleModel, ComplianceRuleReplaceForm, ComplianceRules
from flowles.utils.auth import get_verified_user
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter()

# Each user's compliance rules are private, like their SOPs and reference documents.


@router.get('/', response_model=list[ComplianceRuleModel])
async def list_rules(user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    return await ComplianceRules.list_by_user_id(user.id, db=db)


@router.post('/replace', response_model=list[ComplianceRuleModel])
async def replace_rules(form_data: ComplianceRuleReplaceForm, user=Depends(get_verified_user), db: AsyncSession = Depends(get_async_session)):
    saved = await ComplianceRules.replace_for_user(user.id, form_data.rules, db=db)
    if saved is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Rule id already exists.')
    return saved
