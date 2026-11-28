"""Forgot-password endpoints, mounted at /api/v1/auths/password."""

from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, HTTPException, Request, status
from flowles.constants import ERROR_MESSAGES
from flowles.env import FLOWLES_AUTH_TRUSTED_EMAIL_HEADER
from flowles.events import EVENTS, publish_event
from flowles.models.auths import Auths
from flowles.models.users import Users
from flowles.utils.auth import SESSION_SECRET, get_password_hash, validate_password
from flowles.utils.misc import validate_email_format
from flowles.utils.password_reset import (
    make_reset_code,
    send_reset_email,
    verify_reset_code,
)
from flowles.utils.rate_limit import RateLimiter
from pydantic import BaseModel

log = logging.getLogger(__name__)

router = APIRouter()

# Per-address throttle so the endpoint cannot be used to flood an inbox.
forgot_rate_limiter = RateLimiter(limit=3, window=60 * 15)
# Per-client throttle on redemption attempts.
reset_rate_limiter = RateLimiter(limit=10, window=60 * 15)
# Per-address throttle: the 6-digit code must not be brute-forceable from many IPs.
reset_email_rate_limiter = RateLimiter(limit=5, window=60 * 15)

GENERIC_FORGOT_MESSAGE = 'Jika email terdaftar, kode reset password telah dikirim.'
INVALID_CODE_MESSAGE = 'Kode reset password tidak valid atau sudah kedaluwarsa.'

# Strong references so fire-and-forget tasks are not garbage-collected mid-flight.
_background_tasks: set[asyncio.Task] = set()


class ForgotPasswordForm(BaseModel):
    email: str


class ResetPasswordForm(BaseModel):
    email: str
    code: str
    new_password: str


def _ensure_password_auth_enabled():
    # Trusted-header deployments delegate credentials to the reverse proxy.
    if FLOWLES_AUTH_TRUSTED_EMAIL_HEADER:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=ERROR_MESSAGES.ACTION_PROHIBITED)


async def _issue_reset(email: str) -> None:
    try:
        user = await Users.get_user_by_email(email)
        if not user:
            return
        auth = await Auths.get_auth_by_id(user.id)
        if not auth or not auth.active:
            return
        code = make_reset_code(SESSION_SECRET, user.id, auth.password, auth.session_stamp)
        await send_reset_email(user.email, user.name, code)
    except Exception as e:
        log.error('Password reset issue failed: %s', e)


async def _resolve_code(email: str, code: str):
    user = await Users.get_user_by_email(email)
    auth = await Auths.get_auth_by_id(user.id) if user else None
    if not user or not auth or not auth.active:
        return None, None
    if not verify_reset_code(SESSION_SECRET, user.id, auth.password, auth.session_stamp, code):
        return None, None
    return user, auth


@router.post('/forgot')
async def forgot_password(request: Request, form_data: ForgotPasswordForm):
    _ensure_password_auth_enabled()
    email = form_data.email.strip().lower()
    if not validate_email_format(email):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=ERROR_MESSAGES.INVALID_EMAIL_FORMAT)

    if await forgot_rate_limiter.is_limited(request.app.state.redis, f'pwreset:forgot:{email}'):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail=ERROR_MESSAGES.RATE_LIMIT_EXCEEDED)

    # Run lookup + delivery off the request path so response time and body
    # never reveal whether the address belongs to an account.
    task = asyncio.create_task(_issue_reset(email))
    _background_tasks.add(task)
    task.add_done_callback(_background_tasks.discard)
    return {'status': True, 'message': GENERIC_FORGOT_MESSAGE}


@router.post('/reset')
async def reset_password(request: Request, form_data: ResetPasswordForm):
    _ensure_password_auth_enabled()
    client_key = request.client.host if request.client else 'unknown'
    if await reset_rate_limiter.is_limited(request.app.state.redis, f'pwreset:reset:{client_key}'):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail=ERROR_MESSAGES.RATE_LIMIT_EXCEEDED)

    email = form_data.email.strip().lower()
    if await reset_email_rate_limiter.is_limited(request.app.state.redis, f'pwreset:reset-email:{email}'):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail=ERROR_MESSAGES.RATE_LIMIT_EXCEEDED)

    user, auth = await _resolve_code(email, form_data.code)
    if not user:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=INVALID_CODE_MESSAGE)

    if len(form_data.new_password) < 8:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail='Password minimal 8 karakter.')
    try:
        validate_password(form_data.new_password)
    except Exception as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=str(e))

    hashed = await get_password_hash(form_data.new_password)
    try:
        # Compare-and-swap on the snapshot rotates the session stamp, which both
        # signs out existing sessions and voids this reset code.
        success = await Auths.update_user_password_by_id(user.id, hashed, current_auth=auth)
    except ValueError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=INVALID_CODE_MESSAGE) from None
    if not success:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=INVALID_CODE_MESSAGE)

    from flowles.socket.main import disconnect_user_sessions

    await disconnect_user_sessions(user.id)
    await publish_event(
        request,
        EVENTS.AUTH_PASSWORD_CHANGED,
        actor=user,
        subject_id=user.id,
        subject_type='user',
        source='password_reset',
    )
    return {'status': True}
