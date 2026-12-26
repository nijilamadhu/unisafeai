from __future__ import annotations

import re
from dataclasses import dataclass
from difflib import SequenceMatcher

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.entities import Ingredient, IngredientAlias, IngredientSource
from app.services.seed_loader import normalize_additive_code, normalize_token


@dataclass(frozen=True)
class IngredientMatchResult:
    raw_text: str
    ingredient: Ingredient | None
    matched_text: str | None
    match_type: str  # exact_canonical | exact_alias | additive_code | fuzzy | unknown
    confidence: float
    needs_review: bool


_ADDITIVE_CODE_RE = re.compile(r"\b(?:ins|e)\s*\d{3,4}(?:\s*\([ivx0-9a-z]+\)|[a-z])?\b", re.I)
_TRAILING_PERCENT_RE = re.compile(r"\s*\(\s*\d+(?:[.,]\d+)?\s*%?\s*\)\s*$")
_PAREN_CONTENT_RE = re.compile(r"\(([^()]+)\)")

# Common OCR confusions applied cautiously when exact lookup fails
_OCR_CONFUSION_MAP = str.maketrans({"|": "l"})


def _strip_percentage_and_notes(text: str) -> str:
    cleaned = _TRAILING_PERCENT_RE.sub("", text).strip(" .")
    return cleaned


def _extract_candidate_codes(text: str) -> list[str]:
    return [normalize_additive_code(m.group(0)) for m in _ADDITIVE_CODE_RE.finditer(text)]


class IngredientMatcher:
    """Deterministic ingredient matcher following the guide's matching priority:
    1. Normalize case, punctuation, spacing, and cautious OCR confusions.
    2. Exact canonical-name matching.
    3. Exact alias and additive-code (INS / E-code) matching.
    4. Controlled unambiguous fuzzy matching (high threshold + runner-up margin).
    5. Otherwise return `unknown` with `needs_review=True`.
    """

    def __init__(self, db: Session) -> None:
        ingredients = db.scalars(
            select(Ingredient).options(
                selectinload(Ingredient.aliases),
                selectinload(Ingredient.source_links).selectinload(IngredientSource.source),
            )
        ).all()

        self.canonical_map: dict[str, Ingredient] = {}
        self.alias_map: dict[str, tuple[Ingredient, str]] = {}
        self.code_map: dict[str, tuple[Ingredient, str]] = {}
        self.fuzzy_candidates: list[tuple[str, str, Ingredient]] = []

        for ing in ingredients:
            c_norm = normalize_token(ing.canonical_name)
            self.canonical_map[c_norm] = ing
            self.fuzzy_candidates.append((c_norm, ing.canonical_name, ing))
            for al in ing.aliases:
                if al.alias_type in ("ins_code", "e_code"):
                    self.code_map[normalize_additive_code(al.alias)] = (ing, al.alias)
                else:
                    a_norm = normalize_token(al.alias)
                    self.alias_map[a_norm] = (ing, al.alias)
                    self.fuzzy_candidates.append((a_norm, al.alias, ing))

    def match_one(self, raw_text: str) -> IngredientMatchResult:
        original = raw_text.strip()
        if not original:
            return IngredientMatchResult(original, None, None, "unknown", 0.0, True)

        cleaned = _strip_percentage_and_notes(original).translate(_OCR_CONFUSION_MAP)
        norm_full = normalize_token(cleaned)

        # Strip parenthetical notes like "Citric acid (E330)" -> primary="Citric acid"
        primary_no_parens = _PAREN_CONTENT_RE.sub("", cleaned).strip(" .")
        norm_primary = normalize_token(primary_no_parens)

        # 1. Exact canonical match
        for candidate in (norm_full, norm_primary):
            if candidate and candidate in self.canonical_map:
                ing = self.canonical_map[candidate]
                return IngredientMatchResult(
                    original, ing, ing.canonical_name, "exact_canonical", 1.0, False
                )

        # 2. Exact additive code match (INS / E-code) anywhere in the token
        codes = _extract_candidate_codes(cleaned)
        for code in codes:
            if code in self.code_map:
                ing, matched_alias = self.code_map[code]
                return IngredientMatchResult(
                    original, ing, matched_alias, "additive_code", 0.98, False
                )
            # Also try base code without sub-letter/roman numeral if exact code isn't listed (flagged for review)
            base_code = re.sub(r"\([^)]+\)$", "", code)
            if base_code != code and base_code in self.code_map:
                ing, matched_alias = self.code_map[base_code]
                return IngredientMatchResult(
                    original, ing, matched_alias, "additive_code", 0.85, True
                )

        # 3. Exact alias match (full text, text outside parens, and text inside parens)
        paren_parts = [normalize_token(p) for p in _PAREN_CONTENT_RE.findall(cleaned)]
        for candidate in (norm_full, norm_primary, *paren_parts):
            if candidate and candidate in self.alias_map:
                ing, matched_alias = self.alias_map[candidate]
                return IngredientMatchResult(
                    original, ing, matched_alias, "exact_alias", 0.96, False
                )
            if candidate and candidate in self.canonical_map:
                ing = self.canonical_map[candidate]
                return IngredientMatchResult(
                    original, ing, ing.canonical_name, "exact_canonical", 0.95, False
                )

        # 4. Controlled fuzzy match (only when unambiguous)
        target = norm_primary or norm_full
        if len(target) >= 4:
            best_by_ing: dict[str, tuple[float, str, Ingredient]] = {}
            for cand_norm, cand_label, ing in self.fuzzy_candidates:
                if abs(len(cand_norm) - len(target)) > max(3, int(len(target) * 0.35)):
                    continue
                score = SequenceMatcher(None, target, cand_norm).ratio()
                prev = best_by_ing.get(ing.id)
                if prev is None or score > prev[0]:
                    best_by_ing[ing.id] = (score, cand_label, ing)

            ranked = sorted(best_by_ing.values(), key=lambda x: x[0], reverse=True)
            if ranked:
                top_score, top_label, top_ing = ranked[0]
                runner_up_score = ranked[1][0] if len(ranked) > 1 else 0.0
                if top_score >= 0.88 and (top_score - runner_up_score) >= 0.05:
                    return IngredientMatchResult(
                        original,
                        top_ing,
                        top_label,
                        "fuzzy",
                        round(top_score, 3),
                        True,  # Always flag fuzzy matches for user confirmation
                    )

        # 5. Unknown / needs review — never force a guess
        return IngredientMatchResult(original, None, None, "unknown", 0.0, True)

    def match_many(self, items: list[str]) -> list[IngredientMatchResult]:
        return [self.match_one(item) for item in items]
