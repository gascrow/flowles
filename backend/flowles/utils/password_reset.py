"""Self-service password reset: stateless one-time tokens and SMTP delivery.

Reset tokens are JWTs signed with the session secret. They carry ``typ =
'password_reset'`` so ``is_valid_token`` rejects them as bearer credentials, and
a fingerprint of the account's current password hash + session stamp. Changing
the password rotates both, so a token can be redeemed exactly once and is
voided by any other credential change.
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
from datetime import timedelta
from email.message import EmailMessage
from urllib.parse import urlencode

import flowles.env  # noqa: F401  (ensures the repository .env is loaded first)
from flowles.utils.auth import create_token, decode_token

log = logging.getLogger(__name__)

TOKEN_TYPE = 'password_reset'

PASSWORD_RESET_URL = os.getenv('PASSWORD_RESET_URL', 'http://localhost:3000/reset-password')
PASSWORD_RESET_TOKEN_EXPIRES_MINUTES = int(os.getenv('PASSWORD_RESET_TOKEN_EXPIRES_MINUTES', '30'))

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


def create_reset_token(user_id: str, password_hash: str, session_stamp: str | None) -> str:
    return create_token(
        {'id': user_id, 'typ': TOKEN_TYPE, 'fp': _fingerprint(password_hash, session_stamp)},
        expires_delta=timedelta(minutes=PASSWORD_RESET_TOKEN_EXPIRES_MINUTES),
    )


def read_reset_token(token: str) -> dict | None:
    """Return the decoded claims if the token is a well-formed, unexpired reset token."""
    data = decode_token(token)
    if not data or data.get('typ') != TOKEN_TYPE or not data.get('id') or not data.get('fp'):
        return None
    return data


def token_matches_auth(claims: dict, password_hash: str, session_stamp: str | None) -> bool:
    return hmac.compare_digest(claims['fp'], _fingerprint(password_hash, session_stamp))


def build_reset_link(token: str) -> str:
    separator = '&' if '?' in PASSWORD_RESET_URL else '?'
    return f'{PASSWORD_RESET_URL}{separator}{urlencode({"token": token})}'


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


async def send_reset_email(email: str, name: str, link: str) -> None:
    """Deliver the reset link. Without SMTP configured, the link is written to the server log."""
    if not is_smtp_configured():
        log.warning(
            'SMTP is not configured (SMTP_HOST/SMTP_FROM). Password reset link for %s: %s',
            email,
            link,
        )
        return

    minutes = PASSWORD_RESET_TOKEN_EXPIRES_MINUTES
    safe_name = html.escape(name or email)
    safe_link = html.escape(link, quote=True)
    message = EmailMessage()
    message['Subject'] = 'Reset password akun Flowles'
    message['From'] = SMTP_FROM
    message['To'] = email
    message.set_content(
        f'Halo {name},\n\n'
        'Kami menerima permintaan untuk mereset password akun Flowles Anda.\n'
        f'Buka tautan berikut untuk membuat password baru (berlaku {minutes} menit):\n\n'
        f'{link}\n\n'
        'Jika Anda tidak meminta reset password, abaikan email ini. Password Anda tidak akan berubah.\n'
    )
    message.add_alternative(
        f"""\
<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:auto;color:#111">
  <h2 style="margin-bottom:8px">Reset password</h2>
  <p>Halo {safe_name},</p>
  <p>Kami menerima permintaan untuk mereset password akun Flowles Anda.
     Tautan ini berlaku selama {minutes} menit.</p>
  <p style="margin:28px 0">
    <a href="{safe_link}" style="background:#000;color:#fff;padding:14px 28px;border-radius:30px;text-decoration:none">
      Buat password baru
    </a>
  </p>
  <p style="color:#717171;font-size:13px">Jika Anda tidak meminta reset password, abaikan email ini.</p>
</div>
""",
        subtype='html',
    )

    try:
        await asyncio.to_thread(_send_smtp, message)
        log.info('Password reset email sent to %s', email)
    except Exception as e:
        log.error('Failed to send password reset email to %s: %s', email, e)
