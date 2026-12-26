from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user, verify_scan_ownership
from app.models.entities import Comparison, ComparisonItem, Scan
from app.schemas.api import ComparisonCreateRequest, ComparisonItemSummary, ComparisonResponse
from app.services.analysis_service import build_scan_report

router = APIRouter(prefix="/comparisons", tags=["comparisons"])


@router.post("", response_model=ComparisonResponse, status_code=status.HTTP_201_CREATED)
def create_comparison(
    payload: ComparisonCreateRequest,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    summaries: list[ComparisonItemSummary] = []
    scans_to_link: list[Scan] = []

    for scan_id in payload.scan_ids:
        scan = db.get(Scan, scan_id)
        if not scan:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Scan '{scan_id}' not found.",
            )
        verify_scan_ownership(scan.user_id, current_user)
        if scan.status != "completed":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Scan '{scan_id}' must be analysed before comparing.",
            )
        report = build_scan_report(db, scan)
        summaries.append(
            ComparisonItemSummary(
                scan_id=scan.id,
                product_name=report.product_name,
                brand=report.brand,
                ingredient_count=len(report.matched_ingredients) + len(report.unknown_ingredients),
                unknown_count=len(report.unknown_ingredients),
                nutrition_facts=report.nutrition_facts,
            )
        )
        scans_to_link.append(scan)

    comp = Comparison(user_id=current_user.id, title=payload.title)
    db.add(comp)
    db.flush()
    for s in scans_to_link:
        db.add(ComparisonItem(comparison_id=comp.id, scan_id=s.id, product_id=s.product_id))
    db.commit()
    db.refresh(comp)

    return ComparisonResponse(
        id=comp.id,
        title=comp.title,
        created_at=comp.created_at,
        items=summaries,
    )
