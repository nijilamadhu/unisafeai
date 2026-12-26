from __future__ import annotations

import hashlib
import json
import logging
from typing import Any

from sqlalchemy.orm import Session

from app.ai.provider import LocalFallbackProvider, get_ai_provider
from app.models.entities import AIExplanationCache
from app.schemas.api import AIExplanationPayload

logger = logging.getLogger(__name__)


def _build_cache_key(findings: dict[str, Any], language: str) -> str:
    canonical = json.dumps({"findings": findings, "language": language}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


async def generate_cached_explanation(
    db: Session,
    findings: dict[str, Any],
    language: str = "en",
) -> AIExplanationPayload:
    """Return a validated, cached AI explanation strictly grounded in verified findings."""
    cache_key = _build_cache_key(findings, language)
    cached = db.get(AIExplanationCache, cache_key)
    if cached and cached.response_json:
        try:
            return AIExplanationPayload.model_validate(cached.response_json)
        except Exception:
            logger.warning("Invalid cached AI payload discarded")

    provider = get_ai_provider()
    try:
        raw_result = await provider.explain_findings(findings, language=language)
        validated = AIExplanationPayload.model_validate(raw_result)
    except Exception as exc:
        logger.warning("Primary AI provider failed (%s); using deterministic fallback.", type(exc).__name__)
        fallback = await LocalFallbackProvider().explain_findings(findings, language=language)
        validated = AIExplanationPayload.model_validate(fallback)

    payload_dict = validated.model_dump()
    if cached:
        cached.response_json = payload_dict
        cached.provider = validated.provider
    else:
        db.add(
            AIExplanationCache(
                cache_key=cache_key,
                language=language,
                provider=validated.provider,
                response_json=payload_dict,
            )
        )
    db.commit()
    return validated
