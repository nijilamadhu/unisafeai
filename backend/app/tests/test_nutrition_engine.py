from __future__ import annotations

from app.services.nutrition_engine import (
    compute_per_serving,
    convert_energy_unit,
    convert_mass_unit,
)


def test_serving_calculation_from_guide_example():
    # Guide Section 12: 20 g sugar per 100 g product, 30 g serving -> 6 g
    amount, unit = compute_per_serving(20.0, "g", "100g", 30.0, "g")
    assert amount == 6.0
    assert unit == "g"


def test_incompatible_basis_returns_none():
    # Do not mix per-100g basis with ml serving size
    amount, unit = compute_per_serving(20.0, "g", "100g", 250.0, "ml")
    assert amount is None
    assert unit is None


def test_missing_serving_size_returns_none():
    amount, unit = compute_per_serving(10.0, "g", "100g", None, None)
    assert amount is None
    assert unit is None


def test_unit_conversions():
    assert convert_mass_unit(340.0, "mg", "g") == 0.34
    assert convert_mass_unit(1.0, "g", "mg") == 1000.0
    assert convert_mass_unit(10.0, "kcal", "g") is None
    assert convert_energy_unit(100.0, "kcal", "kJ") == 418.4
