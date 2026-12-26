from __future__ import annotations

from app.services.label_parser import parse_label_text, split_ingredients_preserving_parens


def test_split_ingredients_expands_additive_groups():
    raw = "Whole wheat flour (42%), Raising agents (INS 500(ii), INS 503(ii)), Emulsifier (E322), Salt"
    parts = split_ingredients_preserving_parens(raw)
    assert parts == [
        "Whole wheat flour (42%)",
        "INS 500(ii)",
        "INS 503(ii)",
        "E322",
        "Salt",
    ]


def test_parse_complete_label():
    sample = (
        "CHOCO CRUNCH BISCUITS\n"
        "No Artificial Preservatives\n"
        "Ingredients: Whole wheat flour (42%), Sugar, Palm oil, "
        "Raising agents (INS 500(ii), INS 503(ii)), Emulsifier (E322), Iodised salt.\n"
        "Allergen Information: Contains wheat and soy.\n"
        "Nutrition Facts (per 100g)\n"
        "Serving size: 30 g\n"
        "Energy: 482 kcal\n"
        "Total Sugars: 21.0 g\n"
        "Added Sugars: 18.0 g\n"
        "Saturated Fat: 9.8 g\n"
        "Sodium: 340 mg\n"
        "Barcode: 8901234567890"
    )
    parsed = parse_label_text(sample)
    assert len(parsed.ingredients_list) == 7
    assert parsed.serving_size_value == 30.0
    assert parsed.serving_size_unit == "g"
    assert parsed.barcode == "8901234567890"
    assert parsed.allergen_text is not None and "wheat" in parsed.allergen_text.lower()
    by_name = {n.nutrient: n for n in parsed.nutrition_entries}
    assert by_name["Energy"].amount == 482.0
    assert by_name["Energy"].unit == "kcal"
    assert by_name["Energy"].basis == "100g"
    assert by_name["Total Sugars"].amount == 21.0
    assert by_name["Saturated Fat"].amount == 9.8
    assert by_name["Sodium"].amount == 340.0
    assert by_name["Sodium"].unit == "mg"
    assert any(c.claim_type == "no_artificial_preservatives" for c in parsed.claims)


def test_ingredients_section_stops_at_nutrition_per_header():
    sample = (
        "Ingredients: Carbonated water, Mystery Flavour X.\n"
        "Nutrition per 100ml\n"
        "Energy: 42 kcal"
    )
    parsed = parse_label_text(sample)
    assert parsed.ingredients_list == ["Carbonated water", "Mystery Flavour X"]
