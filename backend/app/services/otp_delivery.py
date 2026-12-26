from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from typing import Literal

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


def _smtp_configured() -> bool:
    return bool(
        settings.SMTP_HOST.strip()
        and settings.SMTP_USER.strip()
        and settings.SMTP_PASSWORD.strip()
    )


def _twilio_configured() -> bool:
    return bool(
        settings.TWILIO_ACCOUNT_SID.strip()
        and settings.TWILIO_AUTH_TOKEN.strip()
        and settings.TWILIO_FROM_NUMBER.strip()
    )


async def send_email_otp(email: str, code: str, purpose: str) -> Literal["smtp", "dev_preview"]:
    if not _smtp_configured():
        logger.info("[DEV OTP] Email=%s Purpose=%s Code=%s", email, purpose, code)
        return "dev_preview"

    msg = EmailMessage()
    sender = settings.SMTP_FROM_EMAIL.strip() or settings.SMTP_USER.strip()
    msg["From"] = sender
    msg["To"] = email
    msg["Subject"] = f"Your Label Reader verification code: {code}"
    msg.set_content(
        f"Your 6-digit Label Reader verification code is: {code}\n\n"
        f"This code expires in {settings.OTP_TTL_MINUTES} minutes.\n"
        f"If you did not request this code, you can safely ignore this email."
    )
    msg.add_alternative(
        f"""
        <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 440px; margin: auto; padding: 24px; border: 1px solid #dce3de; border-radius: 16px;">
          <h2 style="color: #143829; margin: 0 0 8px;">Label Reader Verification</h2>
          <p style="color: #475569; font-size: 14px; margin: 0 0 20px;">Use the 6-digit code below to complete your {purpose.replace('_', ' ')}.</p>
          <div style="background: #f1f7f4; border: 1px solid #c2dfd0; border-radius: 12px; padding: 16px; text-align: center; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0b2219; font-family: monospace;">
            {code}
          </div>
          <p style="color: #64748b; font-size: 12px; margin: 18px 0 0;">Expires in {settings.OTP_TTL_MINUTES} minutes. Never share this code with anyone.</p>
        </div>
        """,
        subtype="html",
    )

    with smtplib.SMTP(settings.SMTP_HOST.strip(), settings.SMTP_PORT, timeout=10) as server:
        if settings.SMTP_USE_TLS:
            server.starttls()
        server.login(settings.SMTP_USER.strip(), settings.SMTP_PASSWORD.strip())
        server.send_message(msg)
    return "smtp"


async def send_sms_otp(phone: str, code: str, purpose: str) -> Literal["twilio", "dev_preview"]:
    if not _twilio_configured():
        logger.info("[DEV OTP] Phone=%s Purpose=%s Code=%s", phone, purpose, code)
        return "dev_preview"

    url = (
        f"https://api.twilio.com/2010-04-01/Accounts/"
        f"{settings.TWILIO_ACCOUNT_SID.strip()}/Messages.json"
    )
    body = (
        f"Your Label Reader verification code is {code}. "
        f"It expires in {settings.OTP_TTL_MINUTES} minutes. Do not share this code."
    )
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            url,
            auth=(settings.TWILIO_ACCOUNT_SID.strip(), settings.TWILIO_AUTH_TOKEN.strip()),
            data={
                "From": settings.TWILIO_FROM_NUMBER.strip(),
                "To": phone,
                "Body": body,
            },
        )
        if resp.status_code >= 400:
            logger.error("Twilio SMS OTP failed with status %s", resp.status_code)
            raise RuntimeError("Could not deliver SMS OTP right now.")
    return "twilio"
