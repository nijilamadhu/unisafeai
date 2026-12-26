# System Architecture

## Overview

```text
Browser (Next.js App Router / PWA)
  |
  | HTTPS / JSON / multipart image upload
  v
FastAPI backend (/api/v1)
  |-- Auth & ownership middleware (Supabase JWT in prod / signed dev token locally)
  |-- Rate limiter (upload & analysis endpoints)
  |-- Image validator (magic bytes, size, dimensions, EXIF orientation)
  |-- Image preprocessor (OpenCV resize, grayscale, deskew, denoise, contrast)
  |-- OCR service (Tesseract via pytesseract, word/line confidence metadata)
  |-- Label text parser (ingredients, nutrition facts, allergens, barcode, claims)
  |-- Ingredient knowledge matcher (exact canonical -> alias/INS/E-code -> cautious fuzzy)
  |-- Nutrition calculator & versioned claim rule registry (deterministic)
  |-- AI explanation service (AIProvider abstraction + Pydantic validation + cache)
  |
  +---- PostgreSQL (Supabase) / SQLite (local dev fallback)
  +---- Private Storage (Supabase bucket `label-images` / local private directory)
  +---- Open Food Facts API v3 (optional cached barcode reference)
  +---- AI Provider API (OpenAI; structured explanations only, fallback when unconfigured)
```

## Recommended Processing Sequence

1. **Create scan record** (`POST /api/v1/scans`) and assign a UUID.
2. **Upload label image** (`POST /api/v1/scans/{id}/upload`): verify content signature (JPEG, PNG, WebP), byte size (`<= MAX_UPLOAD_MB`), and dimensions; store privately.
3. **Run OCR** (`POST /api/v1/scans/{id}/extract`): preprocess working copy, run Tesseract preserving line order and confidence; persist `original_ocr_text` separately from user edits.
4. **Manual review & correction** (`PATCH /api/v1/scans/{id}/text`): allow the user to inspect OCR confidence warnings and correct mistakes before analysis.
5. **Run analysis** (`POST /api/v1/scans/{id}/analyse`):
   - Parse ingredients, nutrition table, allergens, barcode, and marketing claims.
   - Match ingredients deterministically (exact canonical -> exact alias/additive code -> controlled fuzzy match -> `Unknown / needs review`).
   - Run nutrition per-serving conversions only when serving size and compatible units exist.
   - Run claim rules only when required package inputs and verified thresholds exist.
   - Send only verified findings + source IDs to the AI explanation provider.
   - Validate AI JSON against `AIExplanationPayload` Pydantic schema and cache by content hash.
6. **Persist & serve report** (`GET /api/v1/scans/{id}/report`) with rule version, source references, last-reviewed dates, and disclaimer.

## Core Trust Boundary

- OCR text and package claims are **untrusted user/external input** and are never concatenated as system instructions to an LLM.
- Missing evidence or unknown ingredients never produce speculative safety warnings or fabricated citations.
- Open Food Facts data is treated as an optional reference; discrepancies with the photographed package are surfaced explicitly and the package image takes precedence.
