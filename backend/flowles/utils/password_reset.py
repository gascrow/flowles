"""Self-service password reset: stateless one-time codes and SMTP delivery.

A reset code is a 6-digit HMAC of the user id, a fingerprint of the account's
current password hash + session stamp, and a time bucket. Changing the password
rotates the fingerprint, so a code can be redeemed exactly once and is voided
by any other credential change. Nothing is stored server-side.
"""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import html
import logging
import os
import smtplib
import ssl
import time
from email.message import EmailMessage

import flowles.env  # noqa: F401  (ensures the repository .env is loaded first)

log = logging.getLogger(__name__)

CODE_BUCKET_SECONDS = int(os.getenv('PASSWORD_RESET_CODE_BUCKET_MINUTES', '10')) * 60

SMTP_HOST = os.getenv('SMTP_HOST', '')
SMTP_PORT = int(os.getenv('SMTP_PORT', '587'))
SMTP_USERNAME = os.getenv('SMTP_USERNAME', '')
SMTP_PASSWORD = os.getenv('SMTP_PASSWORD', '')
SMTP_FROM = os.getenv('SMTP_FROM', SMTP_USERNAME)
# starttls | ssl | none
SMTP_SECURITY = os.getenv('SMTP_SECURITY', 'starttls').lower()


def is_smtp_configured() -> bool:
    return bool(SMTP_HOST and SMTP_FROM)


def _fingerprint(password_hash: str, session_stamp: str | None) -> str:
    material = f'{password_hash}:{session_stamp or ""}'.encode('utf-8')
    return hashlib.sha256(material).hexdigest()


def _code_for_bucket(secret: str, user_id: str, fp: str, bucket: int) -> str:
    msg = f'pwreset-code:{user_id}:{fp}:{bucket}'.encode('utf-8')
    digest = hmac.new(secret.encode('utf-8'), msg, hashlib.sha256).digest()
    return f'{int.from_bytes(digest[:8], "big") % 1_000_000:06d}'


def make_reset_code(
    secret: str, user_id: str, password_hash: str, session_stamp: str | None, now: float | None = None
) -> str:
    bucket = int(time.time() if now is None else now) // CODE_BUCKET_SECONDS
    return _code_for_bucket(secret, user_id, _fingerprint(password_hash, session_stamp), bucket)


def verify_reset_code(
    secret: str,
    user_id: str,
    password_hash: str,
    session_stamp: str | None,
    code: str,
    now: float | None = None,
) -> bool:
    """Accept the current and previous bucket, so a code lives 1-2 bucket lengths."""
    fp = _fingerprint(password_hash, session_stamp)
    bucket = int(time.time() if now is None else now) // CODE_BUCKET_SECONDS
    candidate = code.strip().encode('utf-8')
    # No short-circuit: always compare both buckets.
    ok = False
    for b in (bucket, bucket - 1):
        ok |= hmac.compare_digest(candidate, _code_for_bucket(secret, user_id, fp, b).encode('utf-8'))
    return ok


def reset_code_ttl_minutes() -> int:
    return CODE_BUCKET_SECONDS // 60


def _send_smtp(message: EmailMessage) -> None:
    if SMTP_SECURITY == 'ssl':
        with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, context=ssl.create_default_context(), timeout=20) as server:
            if SMTP_USERNAME:
                server.login(SMTP_USERNAME, SMTP_PASSWORD)
            server.send_message(message)
        return

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=20) as server:
        if SMTP_SECURITY == 'starttls':
            server.starttls(context=ssl.create_default_context())
        if SMTP_USERNAME:
            server.login(SMTP_USERNAME, SMTP_PASSWORD)
        server.send_message(message)


async def send_reset_email(email: str, name: str, code: str) -> None:
    """Deliver the reset code. Without SMTP configured, the code is written to the server log."""
    if not is_smtp_configured():
        log.warning(
            'SMTP is not configured (SMTP_HOST/SMTP_FROM). Password reset code for %s: %s',
            email,
            code,
        )
        return

    minutes = reset_code_ttl_minutes()
    safe_name = html.escape(name or email)
    message = EmailMessage()
    message['Subject'] = 'Kode reset password akun Flowles'
    message['From'] = SMTP_FROM
    message['To'] = email
    message.set_content(
        f'Halo {name},\n\n'
        'Kami menerima permintaan untuk mereset password akun Flowles Anda.\n'
        f'Kode reset password Anda: {code}\n'
        f'Kode berlaku sekitar {minutes} menit. Jangan bagikan kode ini kepada siapa pun.\n\n'
        'Jika Anda tidak meminta reset password, abaikan email ini. Password Anda tidak akan berubah.\n'
    )
    message.add_alternative(
        f"""\
<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:auto;color:#111">
  <h2 style="margin-bottom:8px">Kode reset password</h2>
  <p>Halo {safe_name},</p>
  <p>Gunakan kode berikut untuk membuat password baru. Kode berlaku sekitar {minutes} menit.</p>
  <p style="margin:28px 0;font-size:32px;letter-spacing:8px;font-weight:bold">{html.escape(code)}</p>
  <p style="color:#717171;font-size:13px">Jangan bagikan kode ini kepada siapa pun. Jika Anda tidak meminta reset password, abaikan email ini.</p>
</div>
""",
        subtype='html',
    )

    try:
        await asyncio.to_thread(_send_smtp, message)
        log.info('Password reset email sent to %s', email)
    except Exception as e:
        log.error('Failed to send password reset email to %s: %s', email, e)
