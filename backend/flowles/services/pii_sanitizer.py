"""PRD Module 3 — Local PII sanitizer (runs before any LLM/embedding call).

Uses Microsoft Presidio Analyzer/Anonymizer when available, falling back to
stdlib regex recognisers for Indonesian identifiers (NIK, NIP, Phone, Title).
Replaces named PICs with their functional role so personal data never leaves
the local service.
"""
from __future__ import annotations

import re
from typing import Dict, List, Tuple

# ── Presidio (optional) ──────────────────────────────────────────────
try:
    from presidio_analyzer import AnalyzerEngine, Pattern, PatternRecognizer
    from presidio_anonymizer import AnonymizerEngine

    _PRESIDIO_AVAILABLE = True
    _analyzer = AnalyzerEngine()
    _anonymizer = AnonymizerEngine()
    # Custom Indonesian recognisers (PRD §4.3)
    _analyzer.registry.add_recognizer(
        PatternRecognizer(
            supported_entity="ID_NIK",
            patterns=[Pattern("nik", r"\b\d{16}\b", 1.0)],
        )
    )
    _analyzer.registry.add_recognizer(
        PatternRecognizer(
            supported_entity="ID_NIP",
            patterns=[Pattern("nip", r"\b\d{8}\s?\d{6}\s?\d\s?\d{3}\b", 1.0)],
        )
    )
except ImportError:  # pragma: no cover - Presidio not installed
    _PRESIDIO_AVAILABLE = False
    _analyzer = None  # type: ignore[assignment]
    _anonymizer = None  # type: ignore[assignment]

# ── Regex recognisers (PRD §4.3) ─────────────────────────────────────
ID_NIK = re.compile(r"\b\d{16}\b")
ID_NIP = re.compile(r"\b\d{8}\s?\d{6}\s?\d\s?\d{3}\b")
ID_PHONE = re.compile(r"(?:\+62|62|0)8\d{8,11}")
ID_TITLE = re.compile(
    r"\b(Bpk\.?|Ibu|Sdr\.?|Sdri\.?|Dr\.?|Ir\.?|H\.?|S\.Kom|M\.M\.)\s+[A-Z][a-zA-Z\. ]+",
    re.IGNORECASE,
)


def _extract_role(text: str) -> str | None:
    """Heuristic: capture the role after a titled person (e.g. ``... selaku Manajer Keuangan``)."""
    m = re.search(r"selaku\s+([A-Z][a-zA-Z ]{2,40})", text, re.IGNORECASE)
    if m:
        return m.group(1).strip()
    return None


def _regex_sanitize(text: str) -> Tuple[str, List[Dict[str, str]]]:
    """Regex-based PII replacement (NIK, NIP, PHONE, titled persons -> roles)."""
    replacements: List[Dict[str, str]] = []
    out = text

    def _sub(pattern: re.Pattern, token: str) -> str:
        nonlocal out
        new, n = pattern.subn(token, out)
        if n:
            replacements.append({"pattern": pattern.pattern, "replaced_with": token, "count": n})
            out = new
        return out

    out = _sub(ID_NIK, "[NIK]")
    out = _sub(ID_NIP, "[NIP]")
    out = _sub(ID_PHONE, "[PHONE]")

    # Titled persons -> their role when resolvable, else a generic role label.
    for m in list(ID_TITLE.finditer(out)):
        span = m.span()
        person = m.group(0)
        role = _extract_role(out[span[1] : span[1] + 60]) or "Pejabat"
        out = out[: span[0]] + role + out[span[1] :]
        replacements.append({"pattern": "ID_TITLED_PERSON", "replaced_with": role, "count": 1})

    return out, replacements


def sanitize(text: str) -> Tuple[str, List[Dict[str, str]]]:
    """Return ``(sanitized_text, replacements)``.

    Replacements are recorded so callers can surface redacted fields.  Named
    persons are collapsed to their functional role (lane) when one is nearby.
    Runs regex-based sanitisation first (NIK, NIP, PHONE, titled persons ->
    roles), then Presidio (if available) as an additional layer for anything
    the regex missed.  PERSON entities are skipped so role text is not
    overwritten.
    """
    out, replacements = _regex_sanitize(text)

    # Step 2: Presidio PII detection (if available) - catch anything regex missed
    if _PRESIDIO_AVAILABLE and _analyzer is not None:
        results = _analyzer.analyze(text=out, language="en")
        # Sort by start position descending so replacements don't shift earlier spans.
        for res in sorted(results, key=lambda r: r.start, reverse=True):
            entity = res.entity_type
            # Skip PERSON entities so role text (e.g. "Manajer Keuangan") is kept.
            if entity == "PERSON":
                continue
            span = out[res.start : res.end]
            # Skip entities already replaced by a placeholder.
            if span.startswith("[") and span.endswith("]"):
                continue
            placeholder = f"[{entity}]"
            out = out[: res.start] + placeholder + out[res.end :]
            replacements.append(
                {"pattern": entity, "replaced_with": placeholder, "count": 1}
            )

    return out, replacements
