from __future__ import annotations

from app.services.claim_rules import assess_claim


def test_no_added_sugar_supported():
    res = assess_claim(
        claim_text="Zero Added Sugar",
        claim_type="no_added_sugar",
        nutrition_by_name={"Added Sugars": {"amount": 0.0, "unit": "g", "basis": "100ml"}},
        matched_canonical_names={"Water", "Citric acid"},
        has_ingredients=True,
    )
    assert res.status == "Supported"
    assert res.rule_id == "CLM-NO-ADDED-SUGAR-01"


def test_no_added_sugar_contradicted_by_ingredient():
    res = assess_claim(
        claim_text="No Added Sugar",
        claim_type="no_added_sugar",
        nutrition_by_name={},
        matched_canonical_names={"Wheat flour", "Sugar"},
        has_ingredients=True,
    )
    assert res.status == "Contradicted"


def test_no_artificial_preservatives_contradicted_by_sodium_benzoate():
    res = assess_claim(
        claim_text="No Artificial Preservatives",
        claim_type="no_artificial_preservatives",
        nutrition_by_name={},
        matched_canonical_names={"Water", "Sodium benzoate"},
        has_ingredients=True,
    )
    assert res.status == "Contradicted"


def test_unverified_regulatory_threshold_returns_needs_review():
    res = assess_claim(
        claim_text="Low Calorie",
        claim_type="low_calorie",
        nutrition_by_name={"Energy": {"amount": 2.0, "unit": "kcal", "basis": "100ml"}},
        matched_canonical_names={"Water"},
        has_ingredients=True,
    )
    assert res.status == "Needs review"
    assert "verification is pending" in res.explanation.lower()


def test_missing_data_returns_insufficient_information():
    res = assess_claim(
        claim_text="No Added Sugar",
        claim_type="no_added_sugar",
        nutrition_by_name={},
        matched_canonical_names=set(),
        has_ingredients=False,
    )
    assert res.status == "Insufficient information"
