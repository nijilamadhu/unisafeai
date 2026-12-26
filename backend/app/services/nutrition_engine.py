from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ComputedNutrition:
    nutrient: str
    amount: float
    unit: str
    basis: str
    per_serving_amount: float | None
    per_serving_unit: str | None
    raw_text: str | None = None


def convert_mass_unit(value: float, from_unit: str, to_unit: str) -> float | None:
    """Convert between metric mass units (g, mg, mcg). Returns None for incompatible units."""
    factors_to_g = {"g": 1.0, "mg": 0.001, "mcg": 0.000001}
    f_in = factors_to_g.get(from_unit.lower())
    f_out = factors_to_g.get(to_unit.lower())
    if f_in is None or f_out is None:
        return None
    return (value * f_in) / f_out


def convert_energy_unit(value: float, from_unit: str, to_unit: str) -> float | None:
    """Convert between kcal and kJ."""
    fu = from_unit.lower()
    tu = to_unit.lower()
    if fu == tu:
        return value
    if fu == "kcal" and tu == "kj":
        return round(value * 4.184, 2)
    if fu == "kj" and tu == "kcal":
        return round(value / 4.184, 2)
    return None


def compute_per_serving(
    amount: float,
    unit: str,
    basis: str,
    serving_size_value: float | None,
    serving_size_unit: str | None,
) -> tuple[float | None, str | None]:
    """Deterministically calculate nutrient amount per serving only when inputs are compatible.

    Example: 20 g sugar per 100 g product with a 30 g serving -> 20 * 30 / 100 = 6 g.
    """
    if basis == "serving":
        return round(amount, 2), unit

    if serving_size_value is None or serving_size_value <= 0 or not serving_size_unit:
        return None, None

    unit_norm = serving_size_unit.lower()
    if basis == "100g" and unit_norm == "g":
        return round((amount * serving_size_value) / 100.0, 2), unit
    if basis == "100ml" and unit_norm == "ml":
        return round((amount * serving_size_value) / 100.0, 2), unit

    # Do not mix incompatible bases (e.g., per 100g value with ml serving size)
    return None, None


def normalize_nutrition_for_report(
    nutrient: str,
    amount: float,
    unit: str,
    basis: str,
    serving_size_value: float | None,
    serving_size_unit: str | None,
    raw_text: str | None = None,
) -> ComputedNutrition:
    per_srv, per_srv_unit = compute_per_serving(
        amount=amount,
        unit=unit,
        basis=basis,
        serving_size_value=serving_size_value,
        serving_size_unit=serving_size_unit,
    )
    return ComputedNutrition(
        nutrient=nutrient,
        amount=round(amount, 2),
        unit=unit,
        basis=basis,
        per_serving_amount=per_srv,
        per_serving_unit=per_srv_unit,
        raw_text=raw_text,
    )
