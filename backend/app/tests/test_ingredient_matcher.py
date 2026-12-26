from __future__ import annotations

from app.services.ingredient_matcher import IngredientMatcher


def test_matching_hierarchy(test_db_session):
    matcher = IngredientMatcher(test_db_session)

    # Exact canonical
    r1 = matcher.match_one("Sodium benzoate")
    assert r1.ingredient is not None
    assert r1.ingredient.canonical_name == "Sodium benzoate"
    assert r1.match_type == "exact_canonical"
    assert r1.needs_review is False

    # Additive code (E-code & INS code with whitespace)
    r2 = matcher.match_one("E211")
    assert r2.ingredient is not None and r2.ingredient.canonical_name == "Sodium benzoate"
    assert r2.match_type == "additive_code"

    r3 = matcher.match_one("INS 500(ii)")
    assert r3.ingredient is not None and r3.ingredient.canonical_name == "Sodium bicarbonate"
    assert r3.match_type == "additive_code"

    # Common alias with trailing percentage
    r4 = matcher.match_one("Maida (55%)")
    assert r4.ingredient is not None and r4.ingredient.canonical_name == "Wheat flour"
    assert r4.match_type == "exact_alias"

    # Cautious fuzzy match (minor OCR typo)
    r5 = matcher.match_one("Sodum benzoate")
    assert r5.ingredient is not None and r5.ingredient.canonical_name == "Sodium benzoate"
    assert r5.match_type == "fuzzy"
    assert r5.needs_review is True

    # Unknown ingredient — never forced to match
    r6 = matcher.match_one("Mystery Botanica Extract")
    assert r6.ingredient is None
    assert r6.match_type == "unknown"
    assert r6.needs_review is True
