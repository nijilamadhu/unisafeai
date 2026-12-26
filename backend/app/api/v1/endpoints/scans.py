from __future__ import annotations

import logging
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import SessionLocal, get_db
from app.core.security import (
    AuthenticatedUser,
    enforce_rate_limit,
    get_current_user,
    verify_scan_ownership,
)
from app.models.entities import Scan, ScanImage
from app.schemas.api import (
    ExtractJobResponse,
    ScanCreateRequest,
    ScanOut,
    ScanReportResponse,
    ScanTextUpdateRequest,
)
from app.services.analysis_service import build_scan_report, run_scan_analysis
from app.services.ocr_service import extract_text_from_image, is_tesseract_available
from app.services.storage_service import (
    delete_private_image,
    resolve_local_image_path,
    save_private_image,
    validate_image_bytes,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/scans", tags=["scans"])


def _get_owned_scan(db: Session, scan_id: str, current_user: AuthenticatedUser) -> Scan:
    scan = db.scalar(
        select(Scan).where(Scan.id == scan_id).options(selectinload(Scan.images))
    )
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found.")
    verify_scan_ownership(scan.user_id, current_user)
    return scan


def _run_ocr_background(scan_id: str, image_path: str, language: str) -> None:
    with SessionLocal() as db:
        scan = db.get(Scan, scan_id)
        if not scan:
            return
        try:
            result = extract_text_from_image(Path(image_path), language=language)
            scan.original_ocr_text = result.text
            scan.ocr_confidence = result.confidence
            scan.ocr_metadata = {
                "engine": result.engine,
                "lines": result.lines,
                "warning": result.low_confidence_warning,
            }
            scan.status = "extracted"
            scan.error_message = None
        except Exception as exc:
            logger.warning("OCR extraction failed for scan %s: %s", scan_id, type(exc).__name__)
            scan.status = "ocr_failed"
            scan.error_message = str(exc)[:500]
        db.commit()


@router.post("", response_model=ScanOut, status_code=status.HTTP_201_CREATED)
def create_scan(
    payload: ScanCreateRequest,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    scan = Scan(
        user_id=current_user.id,
        product_name_hint=payload.product_name_hint,
        brand_hint=payload.brand_hint,
        language=payload.language,
        status="created",
    )
    db.add(scan)
    db.commit()
    db.refresh(scan)
    return scan


@router.post("/{scan_id}/upload", response_model=ScanOut)
async def upload_scan_image(
    scan_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
    _rate: None = Depends(enforce_rate_limit),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    data = await file.read()
    validated = validate_image_bytes(data)
    storage_rel_path = save_private_image(current_user.id, scan.id, validated)

    scan_img = ScanImage(
        scan_id=scan.id,
        storage_path=storage_rel_path,
        mime_type=validated.mime_type,
        file_size=len(validated.content),
        width=validated.width,
        height=validated.height,
    )
    db.add(scan_img)
    scan.status = "uploaded"
    scan.error_message = None
    db.commit()
    db.refresh(scan)
    return _get_owned_scan(db, scan.id, current_user)


@router.post(
    "/{scan_id}/extract",
    response_model=ExtractJobResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def start_ocr_extraction(
    scan_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
    _rate: None = Depends(enforce_rate_limit),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    if not scan.images:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Upload a label image before starting OCR extraction.",
        )

    latest_image = sorted(scan.images, key=lambda i: i.created_at, reverse=True)[0]
    local_path = resolve_local_image_path(latest_image.storage_path)
    if not local_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uploaded image file is missing from storage.",
        )

    if not is_tesseract_available():
        scan.status = "ocr_failed"
        scan.error_message = (
            "Tesseract OCR binary is not installed on this server. "
            "Install Tesseract (e.g., `winget install UB-Mannheim.TesseractOCR`) "
            "or paste/type the label text manually on the review screen."
        )
        db.commit()
        return ExtractJobResponse(
            scan_id=scan.id,
            status=scan.status,
            ocr_confidence=None,
            message=scan.error_message,
        )

    scan.status = "extracting"
    scan.error_message = None
    db.commit()

    background_tasks.add_task(_run_ocr_background, scan.id, str(local_path), scan.language)
    return ExtractJobResponse(
        scan_id=scan.id,
        status="extracting",
        ocr_confidence=None,
        message="OCR extraction started. Poll GET /api/v1/scans/{id} for completion.",
    )


@router.get("/{scan_id}", response_model=ScanOut)
def get_scan(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    return _get_owned_scan(db, scan_id, current_user)


@router.patch("/{scan_id}/text", response_model=ScanOut)
def update_scan_text(
    scan_id: str,
    payload: ScanTextUpdateRequest,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    # Keep original_ocr_text untouched so raw OCR output is always preserved
    scan.corrected_text = payload.corrected_text.strip()
    if payload.product_name_hint is not None:
        scan.product_name_hint = payload.product_name_hint.strip() or None
    if payload.brand_hint is not None:
        scan.brand_hint = payload.brand_hint.strip() or None
    scan.status = "text_corrected"
    scan.error_message = None
    db.commit()
    db.refresh(scan)
    return _get_owned_scan(db, scan.id, current_user)


@router.post("/{scan_id}/analyse", response_model=ScanReportResponse)
async def analyse_scan(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
    _rate: None = Depends(enforce_rate_limit),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    try:
        return await run_scan_analysis(db, scan)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/{scan_id}/report", response_model=ScanReportResponse)
def get_scan_report(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    if scan.status not in ("completed", "analysing"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Analysis report is not ready yet. Run POST /api/v1/scans/{id}/analyse first.",
        )
    return build_scan_report(db, scan)


@router.delete("/{scan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scan(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    scan = _get_owned_scan(db, scan_id, current_user)
    for img in scan.images:
        delete_private_image(img.storage_path)
    db.delete(scan)
    db.commit()
    return None
