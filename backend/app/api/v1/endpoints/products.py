from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user
from app.models.entities import Product, Scan
from app.schemas.api import BarcodeLookupResponse, ProductOut, ScanListItem
from app.services.open_food_facts import lookup_barcode_open_food_facts

router = APIRouter(prefix="/products", tags=["products"])


@router.get("/barcode/{code}", response_model=BarcodeLookupResponse)
async def lookup_barcode(
    code: str,
    db: Session = Depends(get_db),
    _current_user: AuthenticatedUser = Depends(get_current_user),
):
    return await lookup_barcode_open_food_facts(db, code)


@router.get("/{product_id}", response_model=ProductOut)
def get_product(
    product_id: str,
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    # Only include scans belonging to the requesting user
    user_scans = db.scalars(
        select(Scan)
        .where(Scan.product_id == product.id, Scan.user_id == current_user.id)
        .order_by(Scan.created_at.desc())
    ).all()
    if not user_scans and product.source == "scan":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    return ProductOut(
        id=product.id,
        barcode=product.barcode,
        name=product.name,
        brand=product.brand,
        category=product.category,
        source=product.source,
        updated_at=product.updated_at,
        scans=[ScanListItem.model_validate(s) for s in user_scans],
    )
