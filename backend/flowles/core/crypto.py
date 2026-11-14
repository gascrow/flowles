"""PRD Module 1 — API Key Vault encryption (AES-256-GCM + HMAC-SHA256 blind index).

Pure stdlib + ``cryptography`` (already a backend dependency).  All key material
comes exclusively from environment variables — never hardcoded, never logged.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

_KEK_HEX = os.getenv("MASTER_KEK_HEX", "").strip()
_PIPE = os.getenv("BLIND_INDEX_PEPPER", "").strip()


def _kek() -> bytes:
    if not _KEK_HEX:
        raise RuntimeError("MASTER_KEK_HEX environment variable is required")
    try:
        return bytes.fromhex(_KEK_HEX)
    except ValueError as exc:
        raise RuntimeError("MASTER_KEK_HEX must be a 32-byte hex key") from exc


def encrypt_secret(plain_text: str) -> tuple[str, str]:
    """AES-256-GCM encrypt.  Returns ``(ciphertext_b64, iv_b64)``."""
    aesgcm = AESGCM(_kek())
    iv = os.urandom(12)
    ct = aesgcm.encrypt(iv, plain_text.encode("utf-8"), None)
    return base64.b64encode(ct).decode("ascii"), base64.b64encode(iv).decode("ascii")


def decrypt_secret(ciphertext_b64: str, iv_b64: str) -> str:
    """AES-256-GCM decrypt.  Raises on tampering/wrong key."""
    aesgcm = AESGCM(_kek())
    pt = aesgcm.decrypt(
        base64.b64decode(iv_b64),
        base64.b64decode(ciphertext_b64),
        None,
    )
    return pt.decode("utf-8")


def compute_blind_index(plain_pii: str) -> str:
    """HMAC-SHA256(plain_value, pepper) for exact-match searchable indexing."""
    return hmac.new(
        _PIPE.encode("utf-8"), plain_pii.encode("utf-8"), hashlib.sha256
    ).hexdigest()
