from __future__ import annotations

import io

import pytest
from fastapi import HTTPException
from PIL import Image

from app.services.storage_service import validate_image_bytes


def _make_image_bytes(fmt: str, size: tuple[int, int] = (400, 300)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=(240, 244, 241))
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.mark.parametrize(
    "fmt,expected_mime",
    [("JPEG", "image/jpeg"), ("PNG", "image/png"), ("WEBP", "image/webp")],
)
def test_valid_image_formats_accepted(fmt: str, expected_mime: str):
    raw = _make_image_bytes(fmt)
    result = validate_image_bytes(raw)
    assert result.mime_type == expected_mime
    assert result.width == 400
    assert result.height == 300


def test_empty_file_rejected():
    with pytest.raises(HTTPException) as exc:
        validate_image_bytes(b"")
    assert exc.value.status_code == 400


def test_invalid_magic_bytes_rejected():
    with pytest.raises(HTTPException) as exc:
        validate_image_bytes(b"%PDF-1.4 fake document content pretending to be image")
    assert exc.value.status_code == 415


def test_malformed_jpeg_header_rejected():
    with pytest.raises(HTTPException) as exc:
        validate_image_bytes(b"\xff\xd8\xff\xe0" + b"corrupt" * 10)
    assert exc.value.status_code == 400


def test_tiny_dimensions_rejected():
    raw = _make_image_bytes("PNG", size=(50, 50))
    with pytest.raises(HTTPException) as exc:
        validate_image_bytes(raw)
    assert exc.value.status_code == 400
