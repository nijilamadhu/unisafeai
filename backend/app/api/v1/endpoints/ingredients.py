from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.models.entities import Ingredient, IngredientAlias, IngredientSource
from app.schemas.api import EvidenceSourceOut, IngredientAliasOut, IngredientDetailOut

router = APIRouter(prefix="/ingredients", tags=["ingredients"])


def _serialize_ingredient(ing: Ingredient) -> IngredientDetailOut:
    sources = [
        EvidenceSourceOut.model_validate(link.source)
        for link in ing.source_links
        if link.source is not None
    ]
    return IngredientDetailOut(
        id=ing.id,
        canonical_name=ing.canonical_name,
        description=ing.description,
        function=ing.function,
        category=ing.category,
        review_status=ing.review_status,
        last_reviewed=ing.last_reviewed,
        aliases=[IngredientAliasOut.model_validate(a) for a in ing.aliases],
        sources=sorted(sources, key=lambda s: s.source_code),
    )


@router.get("/search", response_model=list[IngredientDetailOut])
def search_ingredients(
    q: str = Query(default="", max_length=120),
    limit: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
):
    term = q.strip().lower()
    stmt = (
        select(Ingredient)
        .options(
            selectinload(Ingredient.aliases),
            selectinload(Ingredient.source_links).selectinload(IngredientSource.source),
        )
        .order_by(Ingredient.canonical_name)
    )
    if term:
        like_pat = f"%{term}%"
        compact = term.replace(" ", "")
        compact_pat = f"%{compact}%"
        alias_sub = (
            select(IngredientAlias.ingredient_id)
            .where(
                or_(
                    IngredientAlias.alias.ilike(like_pat),
                    IngredientAlias.normalized_alias.ilike(compact_pat),
                )
            )
            .distinct()
        )
        stmt = stmt.where(
            or_(
                Ingredient.canonical_name.ilike(like_pat),
                Ingredient.function.ilike(like_pat),
                Ingredient.id.in_(alias_sub),
            )
        )
    rows = db.scalars(stmt.limit(limit)).all()
    return [_serialize_ingredient(r) for r in rows]


@router.get("/{ingredient_id}", response_model=IngredientDetailOut)
def get_ingredient(ingredient_id: str, db: Session = Depends(get_db)):
    ing = db.scalar(
        select(Ingredient)
        .where(Ingredient.id == ingredient_id)
        .options(
            selectinload(Ingredient.aliases),
            selectinload(Ingredient.source_links).selectinload(IngredientSource.source),
        )
    )
    if not ing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ingredient not found.")
    return _serialize_ingredient(ing)
