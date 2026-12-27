from __future__ import annotations

import re
from dataclasses import dataclass, field


@dataclass
class ParsedNutritionEntry:
    nutrient: str
    amount: float
    unit: str
    basis: str  # "100g" | "100ml" | "serving"
    raw_text: str


@dataclass
class ParsedClaim:
    claim_text: str
    claim_type: str


@dataclass
class ParsedLabel:
    ingredients_raw: str | None = None
    ingredients_list: list[str] = field(default_factory=list)
    nutrition_entries: list[ParsedNutritionEntry] = field(default_factory=list)
    serving_size_value: float | None = None
    serving_size_unit: str | None = None
    allergen_text: str | None = None
    barcode: str | None = None
    claims: list[ParsedClaim] = field(default_factory=list)


_NUTRIENT_PATTERNS: list[tuple[str, str]] = [
    ("Energy", r"\b(?:energy|calories)\b"),
    ("Total Fat", r"\b(?:total\s+fat|fat)\b"),
    ("Saturated Fat", r"\b(?:saturated\s+fat|sat\.?\s*fat|saturates)\b"),
    ("Trans Fat", r"\btrans\s+fat\b"),
    ("Cholesterol", r"\bcholesterol\b"),
    ("Sodium", r"\bsodium\b"),
    ("Salt", r"\bsalt\b"),
    ("Carbohydrate", r"\b(?:total\s+carbohydrate[s]?|carbohydrate[s]?|carbs)\b"),
    ("Total Sugars", r"\b(?:total\s+sugars?|sugars?)\b"),
    ("Added Sugars", r"\badded\s+sugars?\b"),
    ("Dietary Fibre", r"\b(?:dietary\s+fib(?:re|er)|fib(?:re|er))\b"),
    ("Protein", r"\bprotein\b"),
]

_CLAIM_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("no_added_sugar", re.compile(r"\b(?:no|zero)\s+added\s+sugar[s]?\b", re.I)),
    ("sugar_free", re.compile(r"\b(?:sugar[\s\-]?free|zero\s+sugar)\b", re.I)),
    ("low_calorie", re.compile(r"\blow[\s\-]?calorie\b", re.I)),
    ("no_artificial_preservatives", re.compile(r"\bno\s+(?:artificial\s+)?preservatives?\b", re.I)),
    ("no_artificial_colors", re.compile(r"\bno\s+artificial\s+colou?rs?\b", re.I)),
    ("high_protein", re.compile(r"\b(?:high\s+protein|source\s+of\s+protein|protein[\s\-]?rich)\b", re.I)),
    ("high_fiber", re.compile(r"\b(?:high\s+fib(?:re|er)|source\s+of\s+fib(?:re|er))\b", re.I)),
    ("whole_grain", re.compile(r"\bwhole\s+grain(?:\s+goodness)?\b", re.I)),
    ("low_fat", re.compile(r"\blow[\s\-]?fat\b", re.I)),
    ("fat_free", re.compile(r"(?<!trans )(?<!trans-)\bfat[\s\-]?free\b", re.I)),
    ("natural", re.compile(r"\b100%\s*natural|all[\s\-]?natural\b", re.I)),
]

_STOP_SECTION_RE = re.compile(
    r"^\s*(?:allergen|allergy\s+advice|contains\b|may\s+contain|nutrition(?:al)?\s+(?:facts|information|value[s]?|per\b)|"
    r"barcode|best\s+before|storage|manufactured|packed\s+by|net\s+weight|serving\s+size)",
    re.I,
)


def split_ingredients_preserving_parens(raw: str) -> list[str]:
    """Split comma/semicolon-separated ingredient list without breaking inside parentheses.

    Also expands group declarations like `Raising agents (INS 500(ii), INS 503(ii))` into
    individual matchable sub-ingredients while keeping the raw text clean.
    """
    items: list[str] = []
    buf: list[str] = []
    depth = 0
    for ch in raw.replace("[", "(").replace("]", ")"):
        if ch in "([":
            depth += 1
            buf.append(ch)
        elif ch in ")]":
            depth = max(0, depth - 1)
            buf.append(ch)
        elif ch in ",;" and depth == 0:
            token = "".join(buf).strip(" .\t\r\n")
            if token:
                items.append(token)
            buf = []
        else:
            buf.append(ch)
    tail = "".join(buf).strip(" .\t\r\n")
    if tail:
        items.append(tail)

    expanded: list[str] = []
    group_prefix_re = re.compile(
        r"^(?:raising\s+agents?|emulsifiers?|preservatives?|acidity\s+regulators?|"
        r"stabilizers?|stabilisers?|thickeners?|sweeteners?|antioxidants?|"
        r"flavour\s+enhancers?|flavor\s+enhancers?|anti[\s\-]?caking\s+agents?|"
        r"humectants?|colou?rs?|gelling\s+agents?|food\s+additives?)\s*\((.+)\)$",
        re.I,
    )
    for item in items:
        m = group_prefix_re.match(item)
        if m:
            inner = m.group(1)
            sub_items = _split_top_level_commas(inner)
            if sub_items:
                expanded.extend(sub_items)
                continue
        expanded.append(item)
    return expanded


def _split_top_level_commas(text: str) -> list[str]:
    parts: list[str] = []
    buf: list[str] = []
    depth = 0
    for ch in text:
        if ch in "([":
            depth += 1
            buf.append(ch)
        elif ch in ")]":
            depth = max(0, depth - 1)
            buf.append(ch)
        elif ch == "," and depth == 0:
            tok = "".join(buf).strip(" .")
            if tok:
                parts.append(tok)
            buf = []
        else:
            buf.append(ch)
    tail = "".join(buf).strip(" .")
    if tail:
        parts.append(tail)
    return parts


def _detect_basis(text: str) -> str:
    lower = text.lower()
    if re.search(r"per\s*100\s*ml|/100\s*ml", lower):
        return "100ml"
    if re.search(r"per\s*100\s*g|/100\s*g", lower):
        return "100g"
    if re.search(r"per\s+serving", lower):
        return "serving"
    return "100g"


def _extract_ingredients_section(lines: list[str]) -> str | None:
    start_idx = None
    first_chunk = ""
    ing_header_re = re.compile(r"ingredients?\s*[:\-–]?\s*(.*)", re.I)

    for idx, line in enumerate(lines):
        m = ing_header_re.search(line)
        if m:
            start_idx = idx
            first_chunk = m.group(1).strip()
            break

    if start_idx is None:
        return None

    chunks = [first_chunk] if first_chunk else []
    for line in lines[start_idx + 1 :]:
        stripped = line.strip()
        if not stripped:
            break
        if _STOP_SECTION_RE.match(stripped):
            break
        chunks.append(stripped)

    combined = " ".join(chunks).strip()
    # Stop at trailing period if followed by allergen phrase on the same line
    allergen_split = re.split(
        r"\.\s*(?:allergen|allergy\s+advice|contains\b|may\s+contain)", combined, maxsplit=1, flags=re.I
    )
    return allergen_split[0].strip(" .") or None


def _extract_allergen_text(lines: list[str]) -> str | None:
    matches: list[str] = []
    allergen_re = re.compile(r"^(?:allergen[s]?(?:\s+information|\s+advice)?|allergy\s+advice|contains\b|may\s+contain)", re.I)
    for line in lines:
        stripped = line.strip()
        if allergen_re.match(stripped):
            matches.append(stripped)
    for line in lines:
        for m in re.finditer(r"[.;]\s*((?:contains|may contain|allergen)\b[^.]*)", line, re.I):
            matches.append(m.group(1).strip())
    return " | ".join(matches) if matches else None


def _extract_barcode(text: str) -> str | None:
    labeled = re.search(r"barcode\s*[:\-]?\s*(\d{8,14})", text, re.I)
    if labeled:
        return labeled.group(1)
    # Only accept standalone EAN-13/EAN-8/UPC-A if clearly on its own or preceded by whitespace
    standalone = re.search(r"(?<!\d)(\d{13}|\d{12}|\d{8})(?!\d)", text)
    if standalone:
        return standalone.group(1)
    return None


def _extract_serving_size(text: str) -> tuple[float | None, str | None]:
    m = re.search(r"serving\s+size\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*(g|gm|gms|ml|mL)\b", text, re.I)
    if not m:
        return None, None
    val = float(m.group(1).replace(",", "."))
    unit_raw = m.group(2).lower()
    unit = "ml" if unit_raw == "ml" else "g"
    return val, unit


def _extract_nutrition_entries(lines: list[str], default_basis: str) -> list[ParsedNutritionEntry]:
    entries: list[ParsedNutritionEntry] = []
    seen_nutrients: set[str] = set()
    # Order longer specific patterns (e.g. Saturated Fat, Added Sugars) before generic ones (Fat, Sugars)
    specific = ("Saturated Fat", "Trans Fat", "Added Sugars")
    ordered_patterns = sorted(_NUTRIENT_PATTERNS, key=lambda x: x[0] not in specific)
    value_re = re.compile(r"(\d+(?:[.,]\d+)?)\s*(kcal|kj|g|gm|mg|mcg|µg)\b", re.I)

    for line in lines:
        # Skip ingredient lines to avoid false matches like "salt" inside ingredients
        if re.match(r"^\s*ingredients?\s*:", line, re.I):
            continue
        matched_nutrient = None
        for name, pattern in ordered_patterns:
            m = re.search(pattern, line, re.I)
            if m:
                rest = line[m.end() :]
                val_match = value_re.search(rest)
                # Table layout: "Total Fat (g) 20 4" keeps the unit in the label
                table = re.match(r"\s*\(\s*(kcal|kj|g|gm|mg|mcg)\s*\)\D{0,6}?(\d+(?:[.,]\d+)?)", rest, re.I)
                if table or (name == "Energy" and (table := re.match(r"\s*\((kcal|kj)\)\s*(\d+)", rest, re.I))):
                    val_match = re.match(r"(\S+) (\S+)", f"{table[2]} {table[1]}")
                if val_match:
                    matched_nutrient = name
                    amount = float(val_match.group(1).replace(",", "."))
                    unit_raw = val_match.group(2).lower()
                    if unit_raw == "gm":
                        unit = "g"
                    elif unit_raw == "kj":
                        unit = "kJ"
                    elif unit_raw == "µg":
                        unit = "mcg"
                    else:
                        unit = unit_raw
                    if matched_nutrient not in seen_nutrients:
                        seen_nutrients.add(matched_nutrient)
                        entries.append(
                            ParsedNutritionEntry(
                                nutrient=matched_nutrient,
                                amount=amount,
                                unit=unit,
                                basis=default_basis,
                                raw_text=line.strip(),
                            )
                        )
                    break
    return entries


def _extract_claims(text: str) -> list[ParsedClaim]:
    found: list[ParsedClaim] = []
    seen_types: set[str] = set()
    for claim_type, pattern in _CLAIM_PATTERNS:
        m = pattern.search(text)
        if m and claim_type not in seen_types:
            seen_types.add(claim_type)
            found.append(ParsedClaim(claim_text=m.group(0).strip(), claim_type=claim_type))
    return found


def parse_label_text(raw_text: str) -> ParsedLabel:
    lines = [ln.rstrip() for ln in raw_text.splitlines()]
    ingredients_raw = _extract_ingredients_section(lines)
    ingredients_list = (
        split_ingredients_preserving_parens(ingredients_raw) if ingredients_raw else []
    )
    basis = _detect_basis(raw_text)
    serving_val, serving_unit = _extract_serving_size(raw_text)
    nutrition_entries = _extract_nutrition_entries(lines, default_basis=basis)
    allergen_text = _extract_allergen_text(lines)
    barcode = _extract_barcode(raw_text)
    claims = _extract_claims(raw_text)

    return ParsedLabel(
        ingredients_raw=ingredients_raw,
        ingredients_list=ingredients_list,
        nutrition_entries=nutrition_entries,
        serving_size_value=serving_val,
        serving_size_unit=serving_unit,
        allergen_text=allergen_text,
        barcode=barcode,
        claims=claims,
    )
