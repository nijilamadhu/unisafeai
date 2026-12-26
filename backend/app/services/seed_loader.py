from __future__ import annotations

import json
import logging
import re
from datetime import date
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.entities import EvidenceSource, Ingredient, IngredientAlias, IngredientSource

logger = logging.getLogger(__name__)


def normalize_token(text: str) -> str:
    """Normalize text for deterministic alias/ingredient lookups."""
    cleaned = text.lower().strip()
    # Replace common punctuation separators with spaces
    cleaned = re.sub(r"[\u2013\u2014_/]+", " ", cleaned)
    cleaned = re.sub(r"[^a-z0-9()\s\-]", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def normalize_additive_code(text: str) -> str:
    """Normalize INS / E additive codes, e.g., 'INS 500 (ii)' -> 'ins500(ii)'."""
    cleaned = text.lower().strip()
    cleaned = re.sub(r"\s+", "", cleaned)
    return cleaned


def load_knowledge_base_seeds(db: Session, seeds_dir: str | None = None) -> dict[str, int]:
    base = Path(seeds_dir or settings.SEEDS_DIR)
    sources_path = base / "evidence_sources.json"
    ingredients_path = base / "ingredients_seed.json"

    if not sources_path.exists() or not ingredients_path.exists():
        logger.warning("Seed files not found in %s", base)
        return {"sources_added": 0, "ingredients_added": 0}

    sources_data = json.loads(sources_path.read_text(encoding="utf-8"))
    source_map: dict[str, EvidenceSource] = {}
    sources_added = 0

    for item in sources_data:
        existing = db.scalar(
            select(EvidenceSource).where(EvidenceSource.source_code == item["source_code"])
        )
        if existing:
            source_map[existing.source_code] = existing
            continue
        pub_date = date.fromisoformat(item["publication_date"]) if item.get("publication_date") else None
        src = EvidenceSource(
            source_code=item["source_code"],
            title=item["title"],
            publisher=item["publisher"],
            url=item.get("url"),
            publication_date=pub_date,
            reviewed_at=date.fromisoformat(item["reviewed_at"]),
        )
        db.add(src)
        db.flush()
        source_map[src.source_code] = src
        sources_added += 1

    ingredients_data = json.loads(ingredients_path.read_text(encoding="utf-8"))
    ingredients_added = 0

    for item in ingredients_data:
        existing = db.scalar(
            select(Ingredient).where(Ingredient.canonical_name == item["canonical_name"])
        )
        if existing:
            continue
        ing = Ingredient(
            canonical_name=item["canonical_name"],
            description=item["description"],
            function=item["function"],
            category=item.get("category", "ingredient"),
            review_status=item.get("review_status", "reviewed"),
            last_reviewed=date.fromisoformat(item["last_reviewed"]),
        )
        db.add(ing)
        db.flush()

        alias_types = item.get("alias_types", {})
        seen_normalized: set[str] = set()
        for alias in item.get("aliases", []):
            a_type = alias_types.get(alias, "common_name")
            norm = (
                normalize_additive_code(alias)
                if a_type in ("ins_code", "e_code")
                else normalize_token(alias)
            )
            if not norm or norm in seen_normalized:
                continue
            seen_normalized.add(norm)
            db.add(
                IngredientAlias(
                    ingredient_id=ing.id,
                    alias=alias,
                    normalized_alias=norm,
                    alias_type=a_type,
                )
            )

        for code in item.get("evidence_source_codes", []):
            src = source_map.get(code)
            if src:
                db.add(
                    IngredientSource(
                        ingredient_id=ing.id,
                        source_id=src.id,
                        supporting_note="Curated reference entry for ingredient identity and function.",
                    )
                )
        ingredients_added += 1

    db.commit()
    return {"sources_added": sources_added, "ingredients_added": ingredients_added}


if __name__ == "__main__":
    from app.core.database import SessionLocal, init_db

    init_db()
    with SessionLocal() as session:
        result = load_knowledge_base_seeds(session)
        print(f"Seed load complete: {result}")
