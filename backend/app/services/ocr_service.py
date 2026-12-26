from __future__ import annotations

import logging
import shutil
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from PIL import Image, ImageOps

from app.core.config import settings

logger = logging.getLogger(__name__)


@dataclass
class OCRResult:
    text: str
    confidence: float
    lines: list[dict[str, Any]] = field(default_factory=list)
    low_confidence_warning: str | None = None
    engine: str = "tesseract"


def find_tesseract_binary() -> str | None:
    if settings.TESSERACT_CMD and Path(settings.TESSERACT_CMD).exists():
        return settings.TESSERACT_CMD
    found = shutil.which("tesseract")
    if found:
        return found
    for candidate in (
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        "/usr/bin/tesseract",
        "/usr/local/bin/tesseract",
        "/opt/homebrew/bin/tesseract",
    ):
        if Path(candidate).exists():
            return candidate
    return None


def is_tesseract_available() -> bool:
    return find_tesseract_binary() is not None


def preprocess_label_image(image_path: Path) -> Image.Image:
    """Correct EXIF orientation, upscale small text, denoise, and improve contrast."""
    with Image.open(image_path) as raw:
        img = ImageOps.exif_transpose(raw).convert("RGB")

    # Upscale small labels to improve Tesseract character recognition
    max_side = max(img.size)
    if max_side < 1400:
        scale = 1400 / max(1, max_side)
        img = img.resize((int(img.width * scale), int(img.height * scale)), Image.Resampling.LANCZOS)
    elif max_side > 2800:
        scale = 2800 / max_side
        img = img.resize((int(img.width * scale), int(img.height * scale)), Image.Resampling.LANCZOS)

    try:
        import cv2
        import numpy as np

        arr = np.array(img)
        gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
        # Gentle denoising preserving fine font strokes
        denoised = cv2.fastNlMeansDenoising(gray, h=10, templateWindowSize=7, searchWindowSize=21)
        # Adaptive local contrast enhancement (CLAHE) works well for uneven packaging glare
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(denoised)
        return Image.fromarray(enhanced)
    except Exception:
        # Safe Pillow-only fallback if OpenCV is unavailable
        gray = ImageOps.grayscale(img)
        return ImageOps.autocontrast(gray)


def extract_text_from_image(image_path: Path, language: str = "en") -> OCRResult:
    binary = find_tesseract_binary()
    if not binary:
        raise RuntimeError(
            "Tesseract OCR engine is not installed on this server. "
            "Install Tesseract OCR or paste/type the label text manually on the review screen."
        )

    import pytesseract

    pytesseract.pytesseract.tesseract_cmd = binary
    processed = preprocess_label_image(image_path)

    # Note: Malayalam/Indic OCR requires the corresponding Tesseract traineddata installed separately.
    tess_lang = "eng"
    if language == "ml":
        try:
            langs = pytesseract.get_languages(config="")
            if "mal" in langs:
                tess_lang = "mal+eng"
        except Exception:
            tess_lang = "eng"

    config = "--oem 3 --psm 6"
    data = pytesseract.image_to_data(
        processed,
        lang=tess_lang,
        config=config,
        output_type=pytesseract.Output.DICT,
    )

    line_buckets: dict[tuple[int, int, int], list[tuple[str, float]]] = defaultdict(list)
    word_confs: list[float] = []

    n = len(data.get("text", []))
    for i in range(n):
        word = (data["text"][i] or "").strip()
        if not word:
            continue
        try:
            conf = float(data["conf"][i])
        except (TypeError, ValueError):
            conf = -1.0
        if conf >= 0:
            word_confs.append(conf)
        key = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
        line_buckets[key].append((word, conf))

    ordered_lines: list[dict[str, Any]] = []
    text_lines: list[str] = []
    for key in sorted(line_buckets.keys()):
        items = line_buckets[key]
        line_text = " ".join(w for w, _ in items)
        valid_confs = [c for _, c in items if c >= 0]
        line_conf = round(sum(valid_confs) / len(valid_confs), 1) if valid_confs else None
        text_lines.append(line_text)
        ordered_lines.append({"text": line_text, "confidence": line_conf})

    raw_text = "\n".join(text_lines).strip()
    if not raw_text:
        # Fallback plain string extraction
        raw_text = pytesseract.image_to_string(processed, lang=tess_lang, config=config).strip()

    avg_conf = round(sum(word_confs) / len(word_confs), 1) if word_confs else 0.0
    warning = None
    if avg_conf < 65.0:
        warning = (
            f"OCR confidence is low ({avg_conf}%). Please review and correct the extracted text "
            "or upload a sharper, better-lit photo before running analysis."
        )
    elif avg_conf < 80.0:
        warning = (
            f"OCR confidence is moderate ({avg_conf}%). Double-check additive codes, decimal "
            "points in nutrition values, and allergen lines before running analysis."
        )

    return OCRResult(
        text=raw_text,
        confidence=avg_conf,
        lines=ordered_lines,
        low_confidence_warning=warning,
        engine=f"tesseract ({tess_lang})",
    )
