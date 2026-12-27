from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload

from app.ai.analysis import generate_cached_explanation
from app.ai.provider import STANDARD_DISCLAIMER
from app.models.entities import (
    ClaimAssessment,
    EvidenceSource,
    Ingredient,
    IngredientSource,
    NutritionFact,
    Product,
    ProductClaim,
    ProductIngredient,
    Scan,
)
from app.schemas.api import (
    AIExplanationPayload,
    EvidenceSourceOut,
    ReportClaimItem,
    ReportIngredientItem,
    ReportNutritionItem,
    ScanReportResponse,
)
from app.services.claim_rules import RULE_REGISTRY_VERSION, assess_claim
from app.services.ingredient_matcher import IngredientMatcher
from app.services.label_parser import parse_label_text
from app.services.nutrition_engine import normalize_nutrition_for_report


def _build_ocr_warning(confidence: float | None, has_text: bool) -> str | None:
    if not has_text:
        return "No extracted text available. Upload a label image or paste the printed text."
    if confidence is None:
        return None
    if confidence < 65.0:
        return (
            f"OCR confidence is low ({confidence}%). Check ingredient names, additive codes, "
            "allergens, and nutrition decimal points carefully."
        )
    if confidence < 80.0:
        return (
            f"OCR confidence is moderate ({confidence}%). Confirm printed values on the package."
        )
    return None


def _build_allergen_warning(allergen_text: str | None, ocr_confidence: float | None) -> str:
    if allergen_text:
        return (
            "Allergen text shown exactly as read from the label. Always double-check the physical "
            "package for cross-contact warnings."
        )
    if ocr_confidence is not None and ocr_confidence < 80.0:
        return (
            "No allergen statement was detected, and OCR confidence is below 80%. "
            "Do NOT assume the product is allergen-free; inspect the package directly."
        )
    return (
        "No allergen statement was parsed from this text. Do NOT infer the absence of allergens "
        "without checking the physical package."
    )


async def run_scan_analysis(db: Session, scan: Scan) -> ScanReportResponse:
    """Run deterministic parsing, ingredient matching, nutrition math, claim rules, and AI explanation."""
    text_to_analyse = (scan.corrected_text or scan.original_ocr_text or "").strip()
    if not text_to_analyse:
        raise ValueError("No text available to analyse. Extract text via OCR or enter label text first.")

    scan.status = "analysing"
    scan.error_message = None
    db.commit()

    try:
        parsed = parse_label_text(text_to_analyse)

        # Clear previous derived records on re-analysis so results stay clean
        db.execute(delete(ProductIngredient).where(ProductIngredient.scan_id == scan.id))
        db.execute(delete(NutritionFact).where(NutritionFact.scan_id == scan.id))
        db.execute(delete(ProductClaim).where(ProductClaim.scan_id == scan.id))
        db.flush()

        # Persist parsed scan-level fields
        scan.extracted_barcode = parsed.barcode
        scan.allergen_text = parsed.allergen_text
        scan.serving_size_value = parsed.serving_size_value
        scan.serving_size_unit = parsed.serving_size_unit

        # Upsert/create associated Product record for history & product detail screen
        product_name = (scan.product_name_hint or "").strip() or (
            text_to_analyse.splitlines()[0][:100].strip() if text_to_analyse.splitlines() else "Scanned Food Product"
        )
        if scan.product_id is None:
            product = Product(
                barcode=parsed.barcode,
                name=product_name,
                brand=scan.brand_hint,
                category="packaged_food",
                source="scan",
            )
            db.add(product)
            db.flush()
            scan.product_id = product.id
        else:
            product = db.get(Product, scan.product_id)
            if product:
                if parsed.barcode and not product.barcode:
                    product.barcode = parsed.barcode
                if scan.product_name_hint:
                    product.name = scan.product_name_hint
                if scan.brand_hint:
                    product.brand = scan.brand_hint

        # Match ingredients deterministically
        matcher = IngredientMatcher(db)
        match_results = matcher.match_many(parsed.ingredients_list)

        matched_canonical_names: set[str] = set()
        used_sources: dict[str, EvidenceSource] = {}
        matched_report_items: list[ReportIngredientItem] = []
        unknown_report_items: list[ReportIngredientItem] = []

        for idx, res in enumerate(match_results, start=1):
            ing = res.ingredient
            pi = ProductIngredient(
                product_id=scan.product_id,
                scan_id=scan.id,
                ingredient_id=ing.id if ing else None,
                display_order=idx,
                raw_text=res.raw_text,
                matched_text=res.matched_text,
                match_type=res.match_type,
                confidence=res.confidence,
                needs_review=res.needs_review,
            )
            db.add(pi)

            if ing:
                matched_canonical_names.add(ing.canonical_name)
                source_codes: list[str] = []
                for link in ing.source_links:
                    if link.source:
                        used_sources[link.source.source_code] = link.source
                        source_codes.append(link.source.source_code)
                matched_report_items.append(
                    ReportIngredientItem(
                        display_order=idx,
                        raw_text=res.raw_text,
                        matched_text=res.matched_text,
                        canonical_name=ing.canonical_name,
                        function=ing.function,
                        description=ing.description,
                        match_type=res.match_type,  # type: ignore[arg-type]
                        confidence=res.confidence,
                        needs_review=res.needs_review,
                        review_status=ing.review_status,
                        last_reviewed=ing.last_reviewed,
                        source_codes=sorted(set(source_codes)),
                    )
                )
            else:
                unknown_report_items.append(
                    ReportIngredientItem(
                        display_order=idx,
                        raw_text=res.raw_text,
                        matched_text=None,
                        canonical_name=None,
                        function=None,
                        description=None,
                        match_type="unknown",
                        confidence=0.0,
                        needs_review=True,
                        source_codes=[],
                    )
                )

        # Sweeteners count as added sugar even when not in the knowledge base
        for name in ("Jaggery", "Date syrup"):
            if name.lower() in (parsed.ingredients_raw or "").lower():
                matched_canonical_names.add(name)

        # Save & calculate nutrition facts
        nutrition_report_items: list[ReportNutritionItem] = []
        nutrition_lookup: dict[str, dict[str, Any]] = {}
        for ne in parsed.nutrition_entries:
            db.add(
                NutritionFact(
                    scan_id=scan.id,
                    product_id=scan.product_id,
                    nutrient=ne.nutrient,
                    amount=ne.amount,
                    unit=ne.unit,
                    basis=ne.basis,
                    raw_text=ne.raw_text,
                )
            )
            computed = normalize_nutrition_for_report(
                nutrient=ne.nutrient,
                amount=ne.amount,
                unit=ne.unit,
                basis=ne.basis,
                serving_size_value=parsed.serving_size_value,
                serving_size_unit=parsed.serving_size_unit,
                raw_text=ne.raw_text,
            )
            nutrition_report_items.append(
                ReportNutritionItem(
                    nutrient=computed.nutrient,
                    amount=computed.amount,
                    unit=computed.unit,
                    basis=computed.basis,
                    per_serving_amount=computed.per_serving_amount,
                    per_serving_unit=computed.per_serving_unit,
                    raw_text=computed.raw_text,
                )
            )
            nutrition_lookup[ne.nutrient] = {
                "amount": computed.amount,
                "unit": computed.unit,
                "basis": computed.basis,
            }

        # Evaluate marketing claims deterministically
        claim_report_items: list[ReportClaimItem] = []
        for pc in parsed.claims:
            claim_row = ProductClaim(
                product_id=scan.product_id,
                scan_id=scan.id,
                claim_text=pc.claim_text,
                claim_type=pc.claim_type,
            )
            db.add(claim_row)
            db.flush()
            assessment = assess_claim(
                claim_text=pc.claim_text,
                claim_type=pc.claim_type,
                nutrition_by_name=nutrition_lookup,
                matched_canonical_names=matched_canonical_names,
                has_ingredients=len(parsed.ingredients_list) > 0,
            )
            db.add(
                ClaimAssessment(
                    claim_id=claim_row.id,
                    status=assessment.status,
                    explanation=assessment.explanation,
                    rule_id=assessment.rule_id,
                    rule_version=assessment.rule_version,
                    jurisdiction=assessment.jurisdiction,
                    source_reference=assessment.source_reference,
                    assessed_at=assessment.assessed_at,
                )
            )
            claim_report_items.append(
                ReportClaimItem(
                    claim_text=assessment.claim_text,
                    claim_type=assessment.claim_type,
                    status=assessment.status,
                    explanation=assessment.explanation,
                    rule_id=assessment.rule_id,
                    rule_version=assessment.rule_version,
                    jurisdiction=assessment.jurisdiction,
                    source_reference=assessment.source_reference,
                    assessed_at=assessment.assessed_at,
                )
            )

        ocr_warning = _build_ocr_warning(scan.ocr_confidence, bool(text_to_analyse))

        # Build compact, verified findings payload for AI explanation layer
        verified_findings = {
            "product_name": product_name,
            "ocr_confidence": scan.ocr_confidence,
            "ocr_warning": ocr_warning,
            "matched_ingredients": [
                {
                    "canonical_name": m.canonical_name,
                    "function": m.function,
                    "description": m.description,
                    "source_codes": m.source_codes,
                    "needs_review": m.needs_review,
                }
                for m in matched_report_items
            ],
            "unknown_ingredients": [{"raw_text": u.raw_text} for u in unknown_report_items],
            "nutrition_facts": [
                {
                    "nutrient": n.nutrient,
                    "amount": n.amount,
                    "unit": n.unit,
                    "basis": n.basis,
                    "per_serving_amount": n.per_serving_amount,
                    "per_serving_unit": n.per_serving_unit,
                }
                for n in nutrition_report_items
            ],
            "claims": [
                {"claim_text": c.claim_text, "status": c.status, "rule_id": c.rule_id}
                for c in claim_report_items
            ],
            "available_source_codes": sorted(used_sources.keys()),
        }

        ai_payload = await generate_cached_explanation(db, verified_findings, language=scan.language or "en")
        analysed_at = datetime.now(timezone.utc)
        scan.ai_explanation = ai_payload.model_dump()
        scan.analysis_metadata = {
            "rule_registry_version": RULE_REGISTRY_VERSION,
            "analysed_at": analysed_at.isoformat(),
            "matched_count": len(matched_report_items),
            "unknown_count": len(unknown_report_items),
        }
        scan.status = "completed"
        db.commit()

        return build_scan_report(db, scan)
    except Exception as exc:
        scan.status = "analysis_failed"
        scan.error_message = str(exc)[:500]
        db.commit()
        raise


def build_scan_report(db: Session, scan: Scan) -> ScanReportResponse:
    """Assemble a complete structured report directly from persisted database records."""
    rows = db.scalars(
        select(ProductIngredient)
        .where(ProductIngredient.scan_id == scan.id)
        .options(
            selectinload(ProductIngredient.ingredient)
            .selectinload(Ingredient.source_links)
            .selectinload(IngredientSource.source)
        )
        .order_by(ProductIngredient.display_order)
    ).all()

    matched_items: list[ReportIngredientItem] = []
    unknown_items: list[ReportIngredientItem] = []
    used_sources: dict[str, EvidenceSource] = {}

    for row in rows:
        ing = row.ingredient
        if ing:
            src_codes: list[str] = []
            for link in ing.source_links:
                if link.source:
                    used_sources[link.source.source_code] = link.source
                    src_codes.append(link.source.source_code)
            matched_items.append(
                ReportIngredientItem(
                    display_order=row.display_order,
                    raw_text=row.raw_text,
                    matched_text=row.matched_text,
                    canonical_name=ing.canonical_name,
                    function=ing.function,
                    description=ing.description,
                    match_type=row.match_type,  # type: ignore[arg-type]
                    confidence=row.confidence,
                    needs_review=row.needs_review,
                    review_status=ing.review_status,
                    last_reviewed=ing.last_reviewed,
                    source_codes=sorted(set(src_codes)),
                )
            )
        else:
            unknown_items.append(
                ReportIngredientItem(
                    display_order=row.display_order,
                    raw_text=row.raw_text,
                    matched_text=None,
                    canonical_name=None,
                    function=None,
                    description=None,
                    match_type="unknown",
                    confidence=0.0,
                    needs_review=True,
                    source_codes=[],
                )
            )

    nf_rows = db.scalars(
        select(NutritionFact).where(NutritionFact.scan_id == scan.id)
    ).all()
    nutrition_items = [
        ReportNutritionItem(
            nutrient=c.nutrient,
            amount=c.amount,
            unit=c.unit,
            basis=c.basis,
            per_serving_amount=c.per_serving_amount,
            per_serving_unit=c.per_serving_unit,
            raw_text=c.raw_text,
        )
        for c in (
            normalize_nutrition_for_report(
                nutrient=nf.nutrient,
                amount=nf.amount,
                unit=nf.unit,
                basis=nf.basis,
                serving_size_value=scan.serving_size_value,
                serving_size_unit=scan.serving_size_unit,
                raw_text=nf.raw_text,
            )
            for nf in nf_rows
        )
    ]

    claim_rows = db.scalars(
        select(ProductClaim)
        .where(ProductClaim.scan_id == scan.id)
        .options(selectinload(ProductClaim.assessments))
    ).all()
    claim_items: list[ReportClaimItem] = []
    for cl in claim_rows:
        if not cl.assessments:
            continue
        latest = sorted(cl.assessments, key=lambda a: a.assessed_at, reverse=True)[0]
        claim_items.append(
            ReportClaimItem(
                claim_text=cl.claim_text,
                claim_type=cl.claim_type,
                status=latest.status,  # type: ignore[arg-type]
                explanation=latest.explanation,
                rule_id=latest.rule_id,
                rule_version=latest.rule_version,
                jurisdiction=latest.jurisdiction,
                source_reference=latest.source_reference,
                assessed_at=latest.assessed_at,
            )
        )

    product = db.get(Product, scan.product_id) if scan.product_id else None
    product_name = (
        (product.name if product else None)
        or scan.product_name_hint
        or "Scanned Food Product"
    )
    brand = (product.brand if product else None) or scan.brand_hint
    meta = scan.analysis_metadata or {}
    analysed_at = None
    if meta.get("analysed_at"):
        try:
            analysed_at = datetime.fromisoformat(meta["analysed_at"])
        except ValueError:
            analysed_at = None

    ai_obj = None
    if scan.ai_explanation:
        try:
            ai_obj = AIExplanationPayload.model_validate(scan.ai_explanation)
        except Exception:
            ai_obj = None

    text_present = bool((scan.corrected_text or scan.original_ocr_text or "").strip())
    return ScanReportResponse(
        scan_id=scan.id,
        product_id=scan.product_id,
        product_name=product_name,
        brand=brand,
        status=scan.status,
        scan_date=scan.created_at,
        ocr_confidence=scan.ocr_confidence,
        ocr_warning=_build_ocr_warning(scan.ocr_confidence, text_present),
        original_ocr_text=scan.original_ocr_text,
        corrected_text=scan.corrected_text,
        extracted_barcode=scan.extracted_barcode,
        allergen_text=scan.allergen_text,
        allergen_warning=_build_allergen_warning(scan.allergen_text, scan.ocr_confidence),
        serving_size_value=scan.serving_size_value,
        serving_size_unit=scan.serving_size_unit,
        matched_ingredients=matched_items,
        unknown_ingredients=unknown_items,
        nutrition_facts=nutrition_items,
        claims=claim_items,
        sources=[EvidenceSourceOut.model_validate(s) for s in sorted(used_sources.values(), key=lambda x: x.source_code)],
        ai_explanation=ai_obj,
        rule_registry_version=meta.get("rule_registry_version", RULE_REGISTRY_VERSION),
        analysed_at=analysed_at,
        disclaimer=STANDARD_DISCLAIMER,
    )
