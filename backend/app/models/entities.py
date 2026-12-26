from __future__ import annotations

import uuid
from datetime import date, datetime, timezone
from typing import Any, Optional

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _uuid_str() -> str:
    return str(uuid.uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Product(Base):
    __tablename__ = "products"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    barcode: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    brand: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    category: Mapped[str] = mapped_column(String(120), default="packaged_food")
    source: Mapped[str] = mapped_column(String(64), default="scan")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    scans: Mapped[list[Scan]] = relationship(back_populates="product")


class Scan(Base):
    __tablename__ = "scans"
    __table_args__ = (
        Index("idx_scans_user_created", "user_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True, nullable=False)
    product_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="SET NULL"), nullable=True
    )
    product_name_hint: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    brand_hint: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="created", nullable=False)

    # Keep raw OCR text strictly separate from user-corrected text
    original_ocr_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    corrected_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ocr_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ocr_metadata: Mapped[Optional[dict[str, Any]]] = mapped_column(JSON, default=dict)

    extracted_barcode: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    allergen_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    serving_size_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    serving_size_unit: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    language: Mapped[str] = mapped_column(String(16), default="en")

    ai_explanation: Mapped[Optional[dict[str, Any]]] = mapped_column(JSON, nullable=True)
    analysis_metadata: Mapped[Optional[dict[str, Any]]] = mapped_column(JSON, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    product: Mapped[Optional[Product]] = relationship(back_populates="scans")
    images: Mapped[list[ScanImage]] = relationship(
        back_populates="scan", cascade="all, delete-orphan"
    )
    ingredients: Mapped[list[ProductIngredient]] = relationship(
        back_populates="scan", cascade="all, delete-orphan"
    )
    nutrition_facts: Mapped[list[NutritionFact]] = relationship(
        back_populates="scan", cascade="all, delete-orphan"
    )
    claims: Mapped[list[ProductClaim]] = relationship(
        back_populates="scan", cascade="all, delete-orphan"
    )


class ScanImage(Base):
    __tablename__ = "scan_images"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    scan_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("scans.id", ondelete="CASCADE"), index=True, nullable=False
    )
    storage_path: Mapped[str] = mapped_column(String(512), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(64), nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    scan: Mapped[Scan] = relationship(back_populates="images")


class EvidenceSource(Base):
    __tablename__ = "evidence_sources"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    source_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    publisher: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    publication_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    reviewed_at: Mapped[date] = mapped_column(Date, nullable=False)

    ingredient_links: Mapped[list[IngredientSource]] = relationship(
        back_populates="source", cascade="all, delete-orphan"
    )


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    canonical_name: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    function: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(120), default="ingredient")
    review_status: Mapped[str] = mapped_column(String(32), default="reviewed")
    last_reviewed: Mapped[date] = mapped_column(Date, nullable=False)

    aliases: Mapped[list[IngredientAlias]] = relationship(
        back_populates="ingredient", cascade="all, delete-orphan"
    )
    source_links: Mapped[list[IngredientSource]] = relationship(
        back_populates="ingredient", cascade="all, delete-orphan"
    )


class IngredientAlias(Base):
    __tablename__ = "ingredient_aliases"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    ingredient_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ingredients.id", ondelete="CASCADE"), index=True, nullable=False
    )
    alias: Mapped[str] = mapped_column(String(255), nullable=False)
    normalized_alias: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    alias_type: Mapped[str] = mapped_column(String(32), nullable=False)

    ingredient: Mapped[Ingredient] = relationship(back_populates="aliases")


class IngredientSource(Base):
    __tablename__ = "ingredient_sources"

    ingredient_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ingredients.id", ondelete="CASCADE"), primary_key=True
    )
    source_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("evidence_sources.id", ondelete="CASCADE"), primary_key=True
    )
    supporting_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    ingredient: Mapped[Ingredient] = relationship(back_populates="source_links")
    source: Mapped[EvidenceSource] = relationship(back_populates="ingredient_links")


class ProductIngredient(Base):
    __tablename__ = "product_ingredients"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    product_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=True
    )
    scan_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("scans.id", ondelete="CASCADE"), index=True, nullable=True
    )
    ingredient_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("ingredients.id", ondelete="SET NULL"), nullable=True
    )
    display_order: Mapped[int] = mapped_column(Integer, nullable=False)
    raw_text: Mapped[str] = mapped_column(Text, nullable=False)
    matched_text: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    match_type: Mapped[str] = mapped_column(String(32), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.0)
    needs_review: Mapped[bool] = mapped_column(Boolean, default=False)

    scan: Mapped[Optional[Scan]] = relationship(back_populates="ingredients")
    ingredient: Mapped[Optional[Ingredient]] = relationship()


class NutritionFact(Base):
    __tablename__ = "nutrition_facts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    scan_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("scans.id", ondelete="CASCADE"), index=True, nullable=True
    )
    product_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=True
    )
    nutrient: Mapped[str] = mapped_column(String(120), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(16), nullable=False)
    basis: Mapped[str] = mapped_column(String(32), nullable=False)  # 100g | 100ml | serving
    raw_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    scan: Mapped[Optional[Scan]] = relationship(back_populates="nutrition_facts")


class ProductClaim(Base):
    __tablename__ = "product_claims"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    product_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=True
    )
    scan_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("scans.id", ondelete="CASCADE"), index=True, nullable=True
    )
    claim_text: Mapped[str] = mapped_column(Text, nullable=False)
    claim_type: Mapped[str] = mapped_column(String(64), nullable=False)

    scan: Mapped[Optional[Scan]] = relationship(back_populates="claims")
    assessments: Mapped[list[ClaimAssessment]] = relationship(
        back_populates="claim", cascade="all, delete-orphan"
    )


class ClaimAssessment(Base):
    __tablename__ = "claim_assessments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    claim_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("product_claims.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    rule_id: Mapped[str] = mapped_column(String(64), nullable=False)
    rule_version: Mapped[str] = mapped_column(String(32), nullable=False)
    jurisdiction: Mapped[str] = mapped_column(String(64), nullable=False)
    source_reference: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    assessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    claim: Mapped[ProductClaim] = relationship(back_populates="assessments")


class UserPreference(Base):
    __tablename__ = "user_preferences"

    user_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    language: Mapped[str] = mapped_column(String(16), default="en")
    units: Mapped[str] = mapped_column(String(16), default="metric")
    show_advanced_details: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


class Comparison(Base):
    __tablename__ = "comparisons"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), default="Product Comparison")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    items: Mapped[list[ComparisonItem]] = relationship(
        back_populates="comparison", cascade="all, delete-orphan"
    )


class ComparisonItem(Base):
    __tablename__ = "comparison_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    comparison_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("comparisons.id", ondelete="CASCADE"), nullable=False
    )
    product_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="SET NULL"), nullable=True
    )
    scan_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("scans.id", ondelete="SET NULL"), nullable=True
    )

    comparison: Mapped[Comparison] = relationship(back_populates="items")


class AIExplanationCache(Base):
    __tablename__ = "ai_explanation_cache"

    cache_key: Mapped[str] = mapped_column(String(128), primary_key=True)
    language: Mapped[str] = mapped_column(String(16), default="en")
    provider: Mapped[str] = mapped_column(String(64), nullable=False)
    response_json: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class BarcodeLookupCache(Base):
    __tablename__ = "barcode_lookup_cache"

    barcode: Mapped[str] = mapped_column(String(64), primary_key=True)
    source: Mapped[str] = mapped_column(String(64), default="open_food_facts")
    payload_json: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    email: Mapped[Optional[str]] = mapped_column(String(255), unique=True, index=True, nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(32), unique=True, index=True, nullable=True)
    display_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    password_hash: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    phone_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_guest: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    sessions: Mapped[list[AuthSession]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class OTPVerification(Base):
    __tablename__ = "otp_verifications"
    __table_args__ = (
        Index("idx_otp_identifier_purpose", "identifier", "purpose"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    identifier: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    channel: Mapped[str] = mapped_column(String(16), nullable=False)  # "email" | "phone"
    purpose: Mapped[str] = mapped_column(String(32), nullable=False)  # "login" | "register" | "verify_contact"
    code_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_attempts: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    consumed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class AuthSession(Base):
    __tablename__ = "auth_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    user: Mapped[User] = relationship(back_populates="sessions")
