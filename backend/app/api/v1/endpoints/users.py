from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user
from app.models.entities import Scan, UserPreference
from app.schemas.api import ScanListItem, UserPreferenceOut, UserPreferenceUpdateRequest

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/history", response_model=list[ScanListItem])
def list_user_history(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    scans = db.scalars(
        select(Scan)
        .where(Scan.user_id == current_user.id)
        .order_by(Scan.created_at.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    return [ScanListItem.model_validate(s) for s in scans]


@router.get("/preferences", response_model=UserPreferenceOut)
def get_preferences(
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    prefs = db.get(UserPreference, current_user.id)
    if not prefs:
        prefs = UserPreference(
            user_id=current_user.id,
            language="en",
            units="metric",
            show_advanced_details=False,
        )
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


@router.put("/preferences", response_model=UserPreferenceOut)
def update_preferences(
    payload: UserPreferenceUpdateRequest,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    prefs = db.get(UserPreference, current_user.id)
    if not prefs:
        prefs = UserPreference(user_id=current_user.id)
        db.add(prefs)
    prefs.language = payload.language
    prefs.units = payload.units
    prefs.show_advanced_details = payload.show_advanced_details
    db.commit()
    db.refresh(prefs)
    return prefs
