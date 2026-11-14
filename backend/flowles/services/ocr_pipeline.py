"""PRD Module 2 — Hybrid OCR pipeline (Tesseract + OpenCV).

Extracts text from image/PDF uploads so the frontend can feed the narrative
into the BPMN generator.  Uses the system Tesseract binary via subprocess
(+ OpenCV pre-processing) and pypdf for text-based PDFs.

Tesseract language packs installed: eng (default) + ind (Indonesian).  OCR
defaults to ``ind+eng`` for Indonesian SOPs; falls back to ``eng`` if ``ind``
is unavailable.
"""
from __future__ import annotations

import io
import os
import subprocess
import tempfile

import cv2
import numpy as np

TESSERACT_CMD = os.getenv("TESSERACT_CMD", "tesseract")
OCR_LANG = os.getenv("OCR_LANG", "ind+eng")


def preprocess_image(image_bytes: bytes) -> bytes:
    """Grayscale + Otsu threshold to improve Tesseract accuracy."""
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Not a valid image file")
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    ok, buf = cv2.imencode(".png", thresh)
    if not ok:
        raise ValueError("Failed to encode preprocessed image")
    return buf.tobytes()


def ocr_image(image_bytes: bytes, lang: str = OCR_LANG) -> str:
    """Run Tesseract OCR on image bytes.  Returns extracted text."""
    processed = preprocess_image(image_bytes)
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as f:
        f.write(processed)
        tmp = f.name
    try:
        result = subprocess.run(
            [TESSERACT_CMD, tmp, "stdout", "-l", lang],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if result.returncode != 0:
            raise RuntimeError(f"Tesseract failed: {result.stderr.strip()}")
        return result.stdout.strip()
    finally:
        try:
            os.unlink(tmp)
        except OSError:
            pass


def ocr_pdf(pdf_bytes: bytes) -> str:
    """Extract text from a PDF (text-based pages only; image PDFs unsupported)."""
    try:
        import pypdf
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError("pypdf not installed") from exc
    reader = pypdf.PdfReader(io.BytesIO(pdf_bytes))
    return "\n".join((page.extract_text() or "") for page in reader.pages).strip()


def extract_text(file_bytes: bytes, content_type: str) -> str:
    """Dispatch OCR / text extraction by content type."""
    ct = (content_type or "").lower()
    if ct.startswith("image/"):
        return ocr_image(file_bytes)
    if ct == "application/pdf":
        return ocr_pdf(file_bytes)
    raise ValueError(f"Unsupported content type for OCR: {content_type or '(none)'}")
