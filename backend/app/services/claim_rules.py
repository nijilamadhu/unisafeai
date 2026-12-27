from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from app.schemas.api import ClaimStatus

RULE_REGISTRY_VERSION = "2026.01-mvp-conservative"


@dataclass(frozen=True)
class ClaimRuleSpec:
    rule_id: str
    claim_type: str
    version: str
    jurisdiction: str
    source_reference: str
    effective_date: str
    threshold_verified: bool
    required_inputs: tuple[str, ...]
    exceptions: str


@dataclass(frozen=True)
class ClaimAssessmentResult:
    claim_text: str
    claim_type: str
    status: ClaimStatus
    explanation: str
    rule_id: str
    rule_version: str
    jurisdiction: str
    source_reference: str
    assessed_at: datetime


# Per the project guide (Section 12):
# Do NOT hard-code regulatory thresholds from memory. Verify official FSSAI (or target
# jurisdiction) regulations and amendments before marking threshold_verified=True.
CLAIM_RULE_REGISTRY: dict[str, ClaimRuleSpec] = {
    "no_added_sugar": ClaimRuleSpec(
        rule_id="CLM-NO-ADDED-SUGAR-01",
        claim_type="no_added_sugar",
        version="1.0",
        jurisdiction="General / India (verify FSSAI)",
        source_reference="FSSAI Advertising and Claims Regulations — https://www.fssai.gov.in/",
        effective_date="verify-official-source",
        threshold_verified=True,  # Checks presence of added sugars value / listed sweetening ingredients
        required_inputs=("nutrition:Added Sugars", "ingredients"),
        exceptions="Naturally occurring sugars (e.g., from fruit or milk) do not equal added sugars. Verify local labeling wording.",
    ),
    "no_artificial_preservatives": ClaimRuleSpec(
        rule_id="CLM-NO-PRESERV-01",
        claim_type="no_artificial_preservatives",
        version="1.0",
        jurisdiction="General / Codex GSFA",
        source_reference="Codex GSFA Online — https://www.fao.org/gsfaonline/index.html",
        effective_date="verify-official-source",
        threshold_verified=True,
        required_inputs=("ingredients",),
        exceptions="Ingredients with dual culinary/preservative roles (like vinegar or salt) require review against jurisdiction definitions.",
    ),
    "sugar_free": ClaimRuleSpec(
        rule_id="CLM-SUGAR-FREE-01",
        claim_type="sugar_free",
        version="1.0",
        jurisdiction="India (FSSAI verification pending)",
        source_reference="FSSAI Advertising and Claims Regulations — https://www.fssai.gov.in/",
        effective_date="verify-official-source",
        threshold_verified=False,
        required_inputs=("nutrition:Total Sugars",),
        exceptions="Regulatory numeric threshold must be confirmed from current official regulations before automated pass/fail.",
    ),
    "low_calorie": ClaimRuleSpec(
        rule_id="CLM-LOW-CAL-01",
        claim_type="low_calorie",
        version="1.0",
        jurisdiction="India (FSSAI verification pending)",
        source_reference="FSSAI Advertising and Claims Regulations — https://www.fssai.gov.in/",
        effective_date="verify-official-source",
        threshold_verified=False,
        required_inputs=("nutrition:Energy",),
        exceptions="Solid vs. liquid thresholds differ across jurisdictions; confirm current regulation before encoding.",
    ),
    "high_protein": ClaimRuleSpec(
        rule_id="CLM-HIGH-PROT-01",
        claim_type="high_protein",
        version="1.0",
        jurisdiction="India (FSSAI verification pending)",
        source_reference="FSSAI Advertising and Claims Regulations — https://www.fssai.gov.in/",
        effective_date="verify-official-source",
        threshold_verified=False,
        required_inputs=("nutrition:Protein", "nutrition:Energy"),
        exceptions="Depends on jurisdiction-specific % energy or per-100g/serving criteria.",
    ),
    "high_fiber": ClaimRuleSpec(
        rule_id="CLM-HIGH-FIBER-01",
        claim_type="high_fiber",
        version="1.0",
        jurisdiction="India (FSSAI verification pending)",
        source_reference="FSSAI Advertising and Claims Regulations — https://www.fssai.gov.in/",
        effective_date="verify-official-source",
        threshold_verified=False,
        required_inputs=("nutrition:Dietary Fibre",),
        exceptions="Verify official nutrient claim cutoff values before enabling automated verification.",
    ),
    "low_fat": ClaimRuleSpec(
        rule_id="CLM-LOW-FAT-01",
        claim_type="low_fat",
        version="1.0",
        jurisdiction="India (FSSAI verification pending)",
        source_reference="FSSAI Advertising and Claims Regulations — https://www.fssai.gov.in/",
        effective_date="verify-official-source",
        threshold_verified=False,
        required_inputs=("nutrition:Total Fat",),
        exceptions="Verify solid vs. liquid thresholds from official regulations.",
    ),
}

_KNOWN_PRESERVATIVE_CANONICAL = {
    "Sodium benzoate",
    "Potassium sorbate",
    "Sodium metabisulphite",
    "Calcium propionate",
}

_ADDED_SUGAR_CANONICAL = {
    "Sugar",
    "Invert sugar syrup",
    "Glucose syrup",
    "Dextrose",
    "Honey",
    "Jaggery",
    "Date syrup",
}


def assess_claim(
    claim_text: str,
    claim_type: str,
    nutrition_by_name: dict[str, dict[str, Any]],
    matched_canonical_names: set[str],
    has_ingredients: bool,
) -> ClaimAssessmentResult:
    now = datetime.now(timezone.utc)
    spec = CLAIM_RULE_REGISTRY.get(claim_type)

    if spec is None:
        return ClaimAssessmentResult(
            claim_text=claim_text,
            claim_type=claim_type,
            status="Needs review",
            explanation=(
                "No verified deterministic rule is registered for this marketing claim yet. "
                "Missing evidence does not mean the claim is false."
            ),
            rule_id="CLM-UNREGISTERED",
            rule_version=RULE_REGISTRY_VERSION,
            jurisdiction="General",
            source_reference="No rule registered",
            assessed_at=now,
        )

    # Check if required inputs exist
    missing_inputs: list[str] = []
    for req in spec.required_inputs:
        if req == "ingredients" and not has_ingredients:
            missing_inputs.append("ingredient list")
        elif req.startswith("nutrition:"):
            nutrient_name = req.split(":", 1)[1]
            if nutrient_name not in nutrition_by_name:
                missing_inputs.append(f"nutrition value for {nutrient_name}")

    if not spec.threshold_verified:
        note = (
            f"Regulatory numeric threshold verification is pending for '{claim_text}' "
            f"({spec.jurisdiction}). Review against current official standards instead of relying on an unverified cutoff."
        )
        if missing_inputs:
            note += f" Also missing from parsed label: {', '.join(missing_inputs)}."
        return ClaimAssessmentResult(
            claim_text=claim_text,
            claim_type=claim_type,
            status="Needs review" if not missing_inputs else "Insufficient information",
            explanation=note,
            rule_id=spec.rule_id,
            rule_version=spec.version,
            jurisdiction=spec.jurisdiction,
            source_reference=spec.source_reference,
            assessed_at=now,
        )

    # Deterministic check: no_added_sugar
    if claim_type == "no_added_sugar":
        added_sugar = nutrition_by_name.get("Added Sugars")
        listed_sugars = sorted(matched_canonical_names & _ADDED_SUGAR_CANONICAL)
        if added_sugar is None and not has_ingredients:
            return ClaimAssessmentResult(
                claim_text, claim_type, "Insufficient information",
                "Both the Added Sugars nutrition line and ingredient list are missing from the parsed label.",
                spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
            )
        if added_sugar and added_sugar["amount"] > 0:
            return ClaimAssessmentResult(
                claim_text, claim_type, "Contradicted",
                f"The nutrition panel lists {added_sugar['amount']} {added_sugar['unit']} Added Sugars per {added_sugar['basis']}.",
                spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
            )
        if listed_sugars:
            return ClaimAssessmentResult(
                claim_text, claim_type, "Contradicted",
                f"The ingredient list contains added sweetening ingredient(s): {', '.join(listed_sugars)}.",
                spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
            )
        if added_sugar and added_sugar["amount"] == 0 and has_ingredients:
            return ClaimAssessmentResult(
                claim_text, claim_type, "Supported",
                f"Added Sugars is reported as 0 {added_sugar['unit']} per {added_sugar['basis']} and none of the tracked added sugar ingredients were matched.",
                spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
            )
        return ClaimAssessmentResult(
            claim_text, claim_type, "Insufficient information",
            "Added Sugars is not explicitly listed in the nutrition table; verify the full package text before concluding.",
            spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
        )

    # Deterministic check: no_artificial_preservatives
    if claim_type == "no_artificial_preservatives":
        if not has_ingredients:
            return ClaimAssessmentResult(
                claim_text, claim_type, "Insufficient information",
                "The ingredient list could not be read, so preservative claims cannot be evaluated.",
                spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
            )
        found_preservatives = sorted(matched_canonical_names & _KNOWN_PRESERVATIVE_CANONICAL)
        if found_preservatives:
            return ClaimAssessmentResult(
                claim_text, claim_type, "Contradicted",
                f"The ingredient list includes matched preservative additive(s): {', '.join(found_preservatives)}.",
                spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
            )
        return ClaimAssessmentResult(
            claim_text, claim_type, "Needs review",
            "No tracked chemical preservatives were matched, but unmatched or uncurated ingredients may still exist. Verify the full label.",
            spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
        )

    return ClaimAssessmentResult(
        claim_text, claim_type, "Needs review",
        "Automated rule execution requires manual review for this claim.",
        spec.rule_id, spec.version, spec.jurisdiction, spec.source_reference, now,
    )
