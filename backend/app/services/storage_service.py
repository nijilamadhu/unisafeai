from __future__ import annotations

import io
import logging
from dataclasses import dataclass
from pathlib import Path

from fastapi import HTTPException, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings

logger = logging.getLogger(__name__)

# Allowed MIME types mapped to file extension and Pillow format name
ALLOWED_IMAGE_FORMATS: dict[str, tuple[str, str]] = {
    "image/jpeg": (".jpg", "JPEG"),
    "image/png": (".png", "PNG"),
    "image/webp": (".webp", "WEBP"),
}


@dataclass(frozen=True)
class ValidatedImage:
    content: bytes
    mime_type: str
    extension: str
    width: int
    height: int


def detect_mime_from_magic_bytes(data: bytes) -> str | None:
    """Inspect file signature (magic bytes) instead of trusting filename or browser MIME."""
    if len(data) < 12:
        return None
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def validate_image_bytes(data: bytes) -> ValidatedImage:
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds the maximum allowed size of {settings.MAX_UPLOAD_MB} MB.",
        )

    detected_mime = detect_mime_from_magic_bytes(data)
    if detected_mime not in ALLOWED_IMAGE_FORMATS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only valid JPEG, PNG, and WebP images are supported.",
        )

    extension, expected_format = ALLOWED_IMAGE_FORMATS[detected_mime]

    # Guard against decompression bombs and verify actual image integrity
    Image.MAX_IMAGE_PIXELS = settings.MAX_IMAGE_DIMENSION * settings.MAX_IMAGE_DIMENSION
    try:
        with Image.open(io.BytesIO(data)) as img:
            img.verify()
        with Image.open(io.BytesIO(data)) as img:
            img = ImageOps.exif_transpose(img)
            if img.format and img.format.upper() != expected_format:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail="Image signature does not match its encoded format.",
                )
            width, height = img.size
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is malformed or cannot be decoded as an image.",
        ) from exc

    if width < settings.MIN_IMAGE_DIMENSION or height < settings.MIN_IMAGE_DIMENSION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Image dimensions ({width}x{height}) are too small for reliable OCR. "
                f"Minimum is {settings.MIN_IMAGE_DIMENSION}x{settings.MIN_IMAGE_DIMENSION} px."
            ),
        )
    if width > settings.MAX_IMAGE_DIMENSION or height > settings.MAX_IMAGE_DIMENSION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Image dimensions ({width}x{height}) exceed the maximum supported "
                f"{settings.MAX_IMAGE_DIMENSION}x{settings.MAX_IMAGE_DIMENSION} px."
            ),
        )

    return ValidatedImage(
        content=data,
        mime_type=detected_mime,
        extension=extension,
        width=width,
        height=height,
    )


def save_private_image(user_id: str, scan_id: str, image: ValidatedImage) -> str:
    """Save image under a user-scoped private path.

    Returns the relative storage path (`<user_id>/<scan_id><ext>`).
    Uses local private filesystem storage when Supabase Storage is not configured.
    """
    storage_rel_path = f"{user_id}/{scan_id}{image.extension}"
    target_dir = Path(settings.LOCAL_STORAGE_DIR) / user_id
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = (Path(settings.LOCAL_STORAGE_DIR) / storage_rel_path).resolve()

    # Prevent path traversal
    storage_root = Path(settings.LOCAL_STORAGE_DIR).resolve()
    if not str(target_path).startswith(str(storage_root)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid storage path.")

    target_path.write_bytes(image.content)

    # Optionally mirror to private Supabase Storage bucket if configured
    if settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
        try:
            from supabase import create_client

            client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).upload(
                path=storage_rel_path,
                file=image.content,
                file_options={"content-type": image.mime_type, "upsert": "true"},
            )
        except Exception as exc:  # pragma: no cover - external service path
            logger.warning("Supabase Storage upload failed: %s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to persist image to private cloud storage.",
            ) from exc

    return storage_rel_path


def resolve_local_image_path(storage_rel_path: str) -> Path:
    storage_root = Path(settings.LOCAL_STORAGE_DIR).resolve()
    candidate = (storage_root / storage_rel_path).resolve()
    if not str(candidate).startswith(str(storage_root)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid storage path.")
    return candidate


def delete_private_image(storage_rel_path: str) -> None:
    try:
        local_path = resolve_local_image_path(storage_rel_path)
        if local_path.exists():
            local_path.unlink()
    except OSError as exc:
        logger.warning("Could not delete local image: %s", type(exc).__name__)

    if settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
        try:
            from supabase import create_client

            client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).remove([storage_rel_path])
        except Exception as exc:  # pragma: no cover - external service path
            logger.warning("Supabase Storage deletion failed: %s", type(exc).__name__)
