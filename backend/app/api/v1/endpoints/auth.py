from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.auth_utils import (
    generate_otp_code,
    generate_session_token,
    hash_otp_code,
    hash_password,
    hash_session_token,
    mask_identifier,
    normalize_email,
    normalize_phone,
    verify_otp_code,
    verify_password,
)
from app.core.config import settings
from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user, rate_limiter
from app.models.entities import AuthSession, OTPVerification, User
from app.schemas.api import (
    AuthLinkContactRequest,
    AuthLoginRequest,
    AuthRegisterRequest,
    AuthTokenResponse,
    AuthUserOut,
    OTPSendRequest,
    OTPSendResponse,
    OTPVerifyRequest,
    OTPVerifyResponse,
)
from app.services.otp_delivery import send_email_otp, send_sms_otp

router = APIRouter(prefix="/auth", tags=["auth"])


def _check_auth_rate_limit(request: Request) -> None:
    client_host = request.client.host if request.client else "unknown"
    rate_limiter.check(f"auth:{client_host}:{request.url.path}")


def _issue_session(db: Session, user: User) -> AuthTokenResponse:
    raw_token, token_hash, expires_at = generate_session_token()
    session_row = AuthSession(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
    )
    db.add(session_row)
    db.commit()
    db.refresh(user)
    return AuthTokenResponse(
        access_token=raw_token,
        expires_at=expires_at,
        user=AuthUserOut.model_validate(user),
    )


def _resolve_channel_identifier(
    email_raw: Optional[str], phone_raw: Optional[str]
) -> tuple[str, str]:
    try:
        email = normalize_email(email_raw)
        phone = normalize_phone(phone_raw)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if email and phone:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Send an OTP to either an email address or a phone number one at a time.",
        )
    if email:
        return "email", email
    if phone:
        return "phone", phone
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Provide a valid email address or phone number.",
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(
    payload: AuthRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _check_auth_rate_limit(request)

    try:
        email = normalize_email(payload.email)
        phone = normalize_phone(payload.phone)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if not email and not phone:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide at least an email address or a phone number to register.",
        )

    filters = []
    if email:
        filters.append(User.email == email)
    if phone:
        filters.append(User.phone == phone)

    existing = db.query(User).filter(or_(*filters)).first()
    if existing:
        if email and existing.email == email:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this phone number already exists.",
        )

    user = User(
        email=email,
        phone=phone,
        display_name=(payload.display_name or "").strip() or None,
        password_hash=hash_password(payload.password),
        email_verified=False,
        phone_verified=False,
        is_guest=False,
    )
    db.add(user)
    db.flush()
    return _issue_session(db, user)


@router.post("/login", response_model=AuthTokenResponse)
def login_user(
    payload: AuthLoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _check_auth_rate_limit(request)

    try:
        email = normalize_email(payload.email)
        phone = normalize_phone(payload.phone)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if not email and not phone:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter either your email address or phone number.",
        )

    user: Optional[User] = None
    if email:
        user = db.query(User).filter(User.email == email).first()
    elif phone:
        user = db.query(User).filter(User.phone == phone).first()

    if not user or user.is_guest or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/phone or password.",
        )

    return _issue_session(db, user)


@router.post("/otp/send", response_model=OTPSendResponse)
async def send_otp(
    payload: OTPSendRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _check_auth_rate_limit(request)
    channel, identifier = _resolve_channel_identifier(payload.email, payload.phone)
    now = datetime.now(timezone.utc)

    # Enforce per-identifier resend cooldown
    recent = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.identifier == identifier,
            OTPVerification.purpose == payload.purpose,
            OTPVerification.consumed.is_(False),
        )
        .order_by(OTPVerification.created_at.desc())
        .first()
    )
    if recent:
        created = recent.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        elapsed = (now - created).total_seconds()
        if elapsed < settings.OTP_RESEND_COOLDOWN_SECONDS:
            wait = int(settings.OTP_RESEND_COOLDOWN_SECONDS - elapsed) + 1
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Please wait {wait} seconds before requesting another OTP.",
            )

    # Invalidate older active codes for this identifier & purpose
    db.query(OTPVerification).filter(
        OTPVerification.identifier == identifier,
        OTPVerification.purpose == payload.purpose,
        OTPVerification.consumed.is_(False),
    ).update({"consumed": True})

    otp_id = str(uuid.uuid4())
    code = generate_otp_code()
    expires_at = now + timedelta(minutes=settings.OTP_TTL_MINUTES)

    otp_row = OTPVerification(
        id=otp_id,
        identifier=identifier,
        channel=channel,
        purpose=payload.purpose,
        code_hash=hash_otp_code(otp_id, code),
        attempts=0,
        max_attempts=settings.OTP_MAX_ATTEMPTS,
        consumed=False,
        expires_at=expires_at,
    )
    db.add(otp_row)
    db.commit()

    try:
        if channel == "email":
            delivery_mode = await send_email_otp(identifier, code, payload.purpose)
        else:
            delivery_mode = await send_sms_otp(identifier, code, payload.purpose)
    except Exception as exc:
        otp_row.consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not deliver verification code. Check SMTP/Twilio settings.",
        ) from exc

    allow_dev_preview = (
        delivery_mode == "dev_preview"
        and settings.ENVIRONMENT == "development"
        and settings.AUTH_MODE == "dev"
    )
    masked = mask_identifier(identifier, channel)
    message = (
        f"Verification code generated for {masked} (local dev preview mode)."
        if delivery_mode == "dev_preview"
        else f"A 6-digit verification code has been sent to {masked}."
    )

    return OTPSendResponse(
        otp_id=otp_id,
        channel=channel,  # type: ignore[arg-type]
        destination_masked=masked,
        purpose=payload.purpose,
        expires_in_seconds=settings.OTP_TTL_MINUTES * 60,
        resend_after_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
        delivery_mode=delivery_mode,
        dev_preview_code=code if allow_dev_preview else None,
        message=message,
    )


@router.post("/otp/verify", response_model=OTPVerifyResponse)
def verify_otp(
    payload: OTPVerifyRequest,
    request: Request,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    _check_auth_rate_limit(request)
    channel, identifier = _resolve_channel_identifier(payload.email, payload.phone)
    now = datetime.now(timezone.utc)

    otp_row = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.identifier == identifier,
            OTPVerification.channel == channel,
            OTPVerification.purpose == payload.purpose,
            OTPVerification.consumed.is_(False),
        )
        .order_by(OTPVerification.created_at.desc())
        .first()
    )
    if not otp_row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active OTP found. Please request a new verification code.",
        )

    expires = otp_row.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires <= now:
        otp_row.consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This OTP has expired. Please request a new code.",
        )

    if otp_row.attempts >= otp_row.max_attempts:
        otp_row.consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect attempts. Please request a new OTP.",
        )

    if not verify_otp_code(otp_row.id, payload.code, otp_row.code_hash):
        otp_row.attempts += 1
        remaining = max(0, otp_row.max_attempts - otp_row.attempts)
        if remaining == 0:
            otp_row.consumed = True
        db.commit()
        detail = (
            f"Incorrect code. {remaining} attempt{'s' if remaining != 1 else ''} remaining."
            if remaining > 0
            else "Too many incorrect attempts. Please request a new OTP."
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
        )

    # Single-use: burn code immediately after match
    otp_row.consumed = True

    if payload.purpose == "verify_contact":
        if not authorization or not authorization.lower().startswith("bearer "):
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sign in first to verify a linked email or phone number.",
            )
        token = authorization[7:].strip()
        digest = hash_session_token(token)
        session_row = db.query(AuthSession).filter(AuthSession.token_hash == digest).first()
        if not session_row:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired session.",
            )
        user = db.query(User).filter(User.id == session_row.user_id).first()
        if not user or user.is_guest:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Guest sessions cannot verify contact methods.",
            )

        if channel == "email":
            conflict = db.query(User).filter(User.email == identifier, User.id != user.id).first()
            if conflict:
                db.commit()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="That email address is already linked to another account.",
                )
            user.email = identifier
            user.email_verified = True
        else:
            conflict = db.query(User).filter(User.phone == identifier, User.id != user.id).first()
            if conflict:
                db.commit()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="That phone number is already linked to another account.",
                )
            user.phone = identifier
            user.phone_verified = True

        db.commit()
        db.refresh(user)
        return OTPVerifyResponse(
            verified=True,
            channel=channel,  # type: ignore[arg-type]
            message=f"Your {channel} has been verified.",
            user=AuthUserOut.model_validate(user),
        )

    # login or register via OTP: find or create account and mark verified channel
    sec_email: Optional[str] = None
    sec_phone: Optional[str] = None
    if payload.purpose == "register":
        try:
            if channel == "email" and payload.secondary_phone:
                sec_phone = normalize_phone(payload.secondary_phone)
            if channel == "phone" and payload.secondary_email:
                sec_email = normalize_email(payload.secondary_email)
        except ValueError as exc:
            db.commit()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    user = (
        db.query(User).filter(User.email == identifier).first()
        if channel == "email"
        else db.query(User).filter(User.phone == identifier).first()
    )
    if not user:
        if sec_email and db.query(User).filter(User.email == sec_email).first():
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with that secondary email already exists.",
            )
        if sec_phone and db.query(User).filter(User.phone == sec_phone).first():
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with that secondary phone number already exists.",
            )
        user = User(
            email=identifier if channel == "email" else sec_email,
            phone=identifier if channel == "phone" else sec_phone,
            display_name=(payload.display_name or "").strip() or None,
            password_hash=hash_password(payload.password) if payload.password else None,
            email_verified=(channel == "email"),
            phone_verified=(channel == "phone"),
            is_guest=False,
        )
        db.add(user)
        db.flush()
    else:
        # Nobody has proved ownership of this account before: drop the old password and sessions
        if not (user.email_verified or user.phone_verified):
            user.password_hash = hash_password(payload.password) if payload.password else None
            db.query(AuthSession).filter(AuthSession.user_id == user.id).delete()
        if channel == "email":
            user.email_verified = True
        else:
            user.phone_verified = True
        if sec_email and not user.email and not db.query(User).filter(User.email == sec_email).first():
            user.email = sec_email
        if sec_phone and not user.phone and not db.query(User).filter(User.phone == sec_phone).first():
            user.phone = sec_phone
        if payload.password and not user.password_hash:
            user.password_hash = hash_password(payload.password)
        if payload.display_name and not user.display_name:
            user.display_name = payload.display_name.strip()

    issued = _issue_session(db, user)
    return OTPVerifyResponse(
        verified=True,
        channel=channel,  # type: ignore[arg-type]
        message=f"Verified via {channel} OTP.",
        user=issued.user,
        access_token=issued.access_token,
        expires_at=issued.expires_at,
    )


@router.post("/guest", response_model=AuthTokenResponse)
def guest_login(
    request: Request,
    db: Session = Depends(get_db),
):
    _check_auth_rate_limit(request)

    user = User(display_name="Guest", is_guest=True)
    db.add(user)
    db.flush()
    return _issue_session(db, user)


@router.get("/me", response_model=AuthUserOut)
def get_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == current_user.id).first()
    if not user:
        return AuthUserOut(
            id=current_user.id,
            email=current_user.email,
            phone=current_user.phone,
            display_name="Guest" if current_user.is_guest else None,
            email_verified=False,
            phone_verified=False,
            is_guest=current_user.is_guest,
            created_at=datetime.now(timezone.utc),
        )
    return AuthUserOut.model_validate(user)


@router.patch("/me/contact", response_model=AuthUserOut)
def link_contact(
    payload: AuthLinkContactRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == current_user.id).first()
    if not user or user.is_guest:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sign in with a full account to link an email or phone number.",
        )

    try:
        new_email = normalize_email(payload.email) if payload.email is not None else None
        new_phone = normalize_phone(payload.phone) if payload.phone is not None else None
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if new_email and new_email != user.email:
        conflict = db.query(User).filter(User.email == new_email, User.id != user.id).first()
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That email address is already linked to another account.",
            )
        user.email = new_email
        user.email_verified = False

    if new_phone and new_phone != user.phone:
        conflict = db.query(User).filter(User.phone == new_phone, User.id != user.id).first()
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That phone number is already linked to another account.",
            )
        user.phone = new_phone
        user.phone_verified = False

    if payload.display_name is not None:
        user.display_name = payload.display_name.strip() or None

    db.commit()
    db.refresh(user)
    return AuthUserOut.model_validate(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout_user(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        if token.startswith("lr_"):
            digest = hash_session_token(token)
            row = db.query(AuthSession).filter(AuthSession.token_hash == digest).first()
            if row:
                db.delete(row)
                db.commit()
    return None
