from __future__ import annotations

import logging
import time
import uuid
from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

import httpx
from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.auth_utils import hash_session_token
from app.core.config import settings
from app.core.database import get_db

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    email: Optional[str] = None
    phone: Optional[str] = None
    is_guest: bool = False
    is_dev: bool = False


async def _verify_supabase_token(token: str) -> AuthenticatedUser:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase authentication is not configured on the server.",
        )
    url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/user"
    headers = {
        "Authorization": f"Bearer {token}",
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
    }
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(url, headers=headers)
    except httpx.HTTPError as exc:
        logger.warning("Supabase auth lookup failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service unavailable.",
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        )
    data = resp.json()
    user_id = data.get("id")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication payload.",
        )
    return AuthenticatedUser(
        id=str(user_id),
        email=data.get("email"),
        phone=data.get("phone"),
        is_guest=bool(data.get("is_anonymous", False)),
        is_dev=False,
    )


def _verify_local_session_token(token: str, db: Session) -> AuthenticatedUser:
    from app.models.entities import AuthSession, User

    token_hash = hash_session_token(token)
    session_row = (
        db.query(AuthSession).filter(AuthSession.token_hash == token_hash).first()
    )
    if not session_row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked session token.",
        )

    expires = session_row.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires <= datetime.now(timezone.utc):
        db.delete(session_row)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        )

    user = db.query(User).filter(User.id == session_row.user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found.",
        )

    return AuthenticatedUser(
        id=user.id,
        email=user.email,
        phone=user.phone,
        is_guest=user.is_guest,
        is_dev=False,
    )


async def get_current_user(
    authorization: Optional[str] = Header(default=None),
    x_dev_user_id: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> AuthenticatedUser:
    """Resolve authenticated user identity.

    Supports:
    - Real server-verified local session tokens (`lr_...`) created via `/api/v1/auth/*`
      with scrypt-hashed passwords for both email and phone accounts.
    - Supabase Bearer JWTs when Supabase is configured.
    - `X-Dev-User-Id` fallback strictly in `dev` mode when no Bearer token is provided.
    """
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        if token.startswith("lr_"):
            return _verify_local_session_token(token, db)
        if token and settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
            return await _verify_supabase_token(token)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization token.",
        )

    if settings.AUTH_MODE == "dev" and settings.ENVIRONMENT == "development":
        candidate = (x_dev_user_id or settings.DEV_DEFAULT_USER_ID).strip()
        try:
            normalized_id = str(uuid.UUID(candidate))
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="X-Dev-User-Id must be a valid UUID.",
            ) from exc
        return AuthenticatedUser(
            id=normalized_id,
            email="dev@local.invalid",
            is_guest=True,
            is_dev=True,
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required.",
    )


def verify_scan_ownership(scan_user_id: str, current_user: AuthenticatedUser) -> None:
    if scan_user_id != current_user.id:
        # Return 404 rather than 403 to avoid disclosing existence of other users' scans
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scan not found.",
        )


class SlidingWindowRateLimiter:
    """Simple in-memory rate limiter for upload, analysis, and auth endpoints.

    Note: For multi-worker production deployments, replace with Redis or edge rate limiting.
    """

    def __init__(self, limit_per_minute: int) -> None:
        self.limit = max(1, limit_per_minute)
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        window_start = now - 60.0
        bucket = self._buckets[key]
        while bucket and bucket[0] < window_start:
            bucket.popleft()
        if len(bucket) >= self.limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please wait a moment and try again.",
            )
        bucket.append(now)


rate_limiter = SlidingWindowRateLimiter(settings.RATE_LIMIT_PER_MINUTE)


def enforce_rate_limit(
    request: Request,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> None:
    bucket_key = f"{current_user.id}:{request.url.path}"
    rate_limiter.check(bucket_key)
