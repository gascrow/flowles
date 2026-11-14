"""PRD §5 — Anti-DBA PDP write path.

Encrypts PII form-field values with AES-256-GCM and stores a HMAC-SHA256 blind
index so a DBA can never read plaintext (e.g. NIK) from ``protected_applicant_records``.
Never returns the plaintext to the caller.
"""
from __future__ import annotations

from flowles.core.crypto import encrypt_secret, compute_blind_index
from flowles.internal.db import AsyncSession
from flowles.models.sop import ProtectedApplicantRecord


async def store_protected_applicant_record(
    db: AsyncSession,
    process_instance_id: str,
    field_id: str,
    plain_value: str,
) -> dict:
    """Encrypt *plain_value* and insert a protected record.  Returns no plaintext."""
    ciphertext, iv = encrypt_secret(plain_value)
    blind_index = compute_blind_index(plain_value)

    db.add(
        ProtectedApplicantRecord(
            process_instance_id=process_instance_id,
            field_id=field_id,
            encrypted_value=ciphertext,
            iv_nonce=iv,
            blind_index_hmac=blind_index,
        )
    )
    await db.commit()

    return {
        "field_id": field_id,
        "blind_index_hmac": blind_index,
        "encrypted": True,
    }
