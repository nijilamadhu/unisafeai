from __future__ import annotations

import logging
import re
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.entities import BarcodeLookupCache
from app.schemas.api import BarcodeLookupResponse

logger = logging.getLogger(__name__)

_BARCODE_RE = re.compile(r"^\d{8,14}$")
_CACHE_TTL = timedelta(days=7)


async def lookup_barcode_open_food_facts(db: Session, barcode: str) -> BarcodeLookupResponse:
    code = barcode.strip()
    if not _BARCODE_RE.match(code):
        return BarcodeLookupResponse(
            barcode=code,
            found=False,
            notice="Barcode must contain 8 to 14 digits (EAN-8, UPC-A, EAN-13, or GTIN-14).",
        )

    # Check cache first
    cached = db.get(BarcodeLookupCache, code)
    if cached and cached.fetched_at:
        fetched = cached.fetched_at
        if fetched.tzinfo is None:
            fetched = fetched.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) - fetched < _CACHE_TTL:
            payload = cached.payload_json or {}
            return BarcodeLookupResponse(
                barcode=code,
                found=bool(payload.get("found")),
                cached=True,
                product_name=payload.get("product_name"),
                brands=payload.get("brands"),
                ingredients_text=payload.get("ingredients_text"),
                allergens=payload.get("allergens"),
                nutriments=payload.get("nutriments", {}),
                notice=(
                    "External reference data from Open Food Facts cache. "
                    "If the photographed package differs, prefer the current package image."
                ),
            )

    url = f"https://world.openfoodfacts.org/api/v3/product/{code}.json"
    headers = {"User-Agent": settings.OPENFOODFACTS_USER_AGENT}
    try:
        async with httpx.AsyncClient(timeout=settings.OPENFOODFACTS_TIMEOUT_SECONDS) as client:
            resp = await client.get(url, headers=headers)
    except httpx.HTTPError as exc:
        logger.info("Open Food Facts request failed for barcode lookup: %s", type(exc).__name__)
        return BarcodeLookupResponse(
            barcode=code,
            found=False,
            notice="Open Food Facts could not be reached right now. Continue using the photographed label.",
        )

    if resp.status_code == 404:
        entry = {"found": False}
    elif resp.status_code == 200:
        data = resp.json()
        product = data.get("product") or {}
        if data.get("status") == "success" and product:
            raw_nutriments = product.get("nutriments") or {}
            selected_nutriments = {
                k: raw_nutriments[k]
                for k in (
                    "energy-kcal_100g",
                    "fat_100g",
                    "saturated-fat_100g",
                    "carbohydrates_100g",
                    "sugars_100g",
                    "fiber_100g",
                    "proteins_100g",
                    "sodium_100g",
                )
                if k in raw_nutriments
            }
            entry = {
                "found": True,
                "product_name": product.get("product_name"),
                "brands": product.get("brands"),
                "ingredients_text": product.get("ingredients_text"),
                "allergens": product.get("allergens"),
                "nutriments": selected_nutriments,
            }
        else:
            entry = {"found": False}
    else:
        return BarcodeLookupResponse(
            barcode=code,
            found=False,
            notice=f"Open Food Facts returned status {resp.status_code}. Continue using the photographed label.",
        )

    if cached:
        cached.payload_json = entry
        cached.fetched_at = datetime.now(timezone.utc)
    else:
        db.add(
            BarcodeLookupCache(
                barcode=code,
                source="open_food_facts",
                payload_json=entry,
                fetched_at=datetime.now(timezone.utc),
            )
        )
    db.commit()

    return BarcodeLookupResponse(
        barcode=code,
        found=bool(entry.get("found")),
        cached=False,
        product_name=entry.get("product_name"),
        brands=entry.get("brands"),
        ingredients_text=entry.get("ingredients_text"),
        allergens=entry.get("allergens"),
        nutriments=entry.get("nutriments", {}),
        notice=(
            "External reference data from Open Food Facts. "
            "Treat as a reference only — if the package photo differs, trust the current package image."
        )
        if entry.get("found")
        else "No matching product record was found in Open Food Facts.",
    )
