from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


ClaimStatus = Literal[
    "Supported",
    "Not supported",
    "Contradicted",
    "Insufficient information",
    "Needs review",
]

MatchType = Literal[
    "exact_canonical",
    "exact_alias",
    "additive_code",
    "fuzzy",
    "unknown",
]


# --- Health ---
class HealthResponse(BaseModel):
    status: str
    version: str
    database: str
    tesseract_available: bool
    ai_provider: str
    auth_mode: str


# --- Scans ---
class ScanCreateRequest(BaseModel):
    product_name_hint: Optional[str] = Field(default=None, max_length=255)
    brand_hint: Optional[str] = Field(default=None, max_length=255)
    language: str = Field(default="en", max_length=16)


class ScanImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    mime_type: str
    file_size: int
    width: Optional[int] = None
    height: Optional[int] = None
    created_at: datetime


class ScanTextUpdateRequest(BaseModel):
    corrected_text: str = Field(min_length=1, max_length=25000)
    product_name_hint: Optional[str] = Field(default=None, max_length=255)
    brand_hint: Optional[str] = Field(default=None, max_length=255)


class ScanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    product_id: Optional[str] = None
    product_name_hint: Optional[str] = None
    brand_hint: Optional[str] = None
    status: str
    original_ocr_text: Optional[str] = None
    corrected_text: Optional[str] = None
    ocr_confidence: Optional[float] = None
    ocr_metadata: Optional[dict[str, Any]] = None
    extracted_barcode: Optional[str] = None
    allergen_text: Optional[str] = None
    serving_size_value: Optional[float] = None
    serving_size_unit: Optional[str] = None
    language: str
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    images: list[ScanImageOut] = Field(default_factory=list)


class ScanListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    product_id: Optional[str] = None
    product_name_hint: Optional[str] = None
    brand_hint: Optional[str] = None
    status: str
    ocr_confidence: Optional[float] = None
    extracted_barcode: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class ExtractJobResponse(BaseModel):
    scan_id: str
    status: str
    ocr_confidence: Optional[float] = None
    message: str


# --- Ingredients & Sources ---
class EvidenceSourceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    source_code: str
    title: str
    publisher: str
    url: Optional[str] = None
    publication_date: Optional[date] = None
    reviewed_at: date


class IngredientAliasOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    alias: str
    alias_type: str


class IngredientDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    canonical_name: str
    description: str
    function: str
    category: str
    review_status: str
    last_reviewed: date
    aliases: list[IngredientAliasOut] = Field(default_factory=list)
    sources: list[EvidenceSourceOut] = Field(default_factory=list)


# --- Analysis Report ---
class ReportIngredientItem(BaseModel):
    display_order: int
    raw_text: str
    matched_text: Optional[str] = None
    canonical_name: Optional[str] = None
    function: Optional[str] = None
    description: Optional[str] = None
    match_type: MatchType
    confidence: float
    needs_review: bool
    review_status: Optional[str] = None
    last_reviewed: Optional[date] = None
    source_codes: list[str] = Field(default_factory=list)


class ReportNutritionItem(BaseModel):
    nutrient: str
    amount: float
    unit: str
    basis: str
    per_serving_amount: Optional[float] = None
    per_serving_unit: Optional[str] = None
    raw_text: Optional[str] = None


class ReportClaimItem(BaseModel):
    claim_text: str
    claim_type: str
    status: ClaimStatus
    explanation: str
    rule_id: str
    rule_version: str
    jurisdiction: str
    source_reference: Optional[str] = None
    assessed_at: datetime


class AIExplanationHighlight(BaseModel):
    title: str
    detail: str
    source_codes: list[str] = Field(default_factory=list)


class AIExplanationPayload(BaseModel):
    """Strictly validated JSON schema returned by the AI explanation layer."""

    summary: str
    ingredient_highlights: list[AIExplanationHighlight] = Field(default_factory=list)
    nutrition_note: str
    uncertainty_notes: list[str] = Field(default_factory=list)
    disclaimer: str
    provider: str = "local_fallback"
    language: str = "en"
    cited_source_codes: list[str] = Field(default_factory=list)


class ScanReportResponse(BaseModel):
    scan_id: str
    product_id: Optional[str] = None
    product_name: str
    brand: Optional[str] = None
    status: str
    scan_date: datetime
    ocr_confidence: Optional[float] = None
    ocr_warning: Optional[str] = None
    original_ocr_text: Optional[str] = None
    corrected_text: Optional[str] = None
    extracted_barcode: Optional[str] = None
    allergen_text: Optional[str] = None
    allergen_warning: Optional[str] = None
    serving_size_value: Optional[float] = None
    serving_size_unit: Optional[str] = None
    matched_ingredients: list[ReportIngredientItem] = Field(default_factory=list)
    unknown_ingredients: list[ReportIngredientItem] = Field(default_factory=list)
    nutrition_facts: list[ReportNutritionItem] = Field(default_factory=list)
    claims: list[ReportClaimItem] = Field(default_factory=list)
    sources: list[EvidenceSourceOut] = Field(default_factory=list)
    ai_explanation: Optional[AIExplanationPayload] = None
    rule_registry_version: str
    analysed_at: Optional[datetime] = None
    disclaimer: str


# --- Products & Barcode ---
class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    barcode: Optional[str] = None
    name: str
    brand: Optional[str] = None
    category: str
    source: str
    updated_at: datetime
    scans: list[ScanListItem] = Field(default_factory=list)


class BarcodeLookupResponse(BaseModel):
    barcode: str
    found: bool
    source: str = "open_food_facts"
    cached: bool = False
    product_name: Optional[str] = None
    brands: Optional[str] = None
    ingredients_text: Optional[str] = None
    allergens: Optional[str] = None
    nutriments: dict[str, Any] = Field(default_factory=dict)
    notice: str


# --- Comparisons ---
class ComparisonCreateRequest(BaseModel):
    title: str = Field(default="Product Comparison", max_length=255)
    scan_ids: list[str] = Field(min_length=2, max_length=4)


class ComparisonItemSummary(BaseModel):
    scan_id: str
    product_name: str
    brand: Optional[str] = None
    ingredient_count: int
    unknown_count: int
    nutrition_facts: list[ReportNutritionItem] = Field(default_factory=list)


class ComparisonResponse(BaseModel):
    id: str
    title: str
    created_at: datetime
    items: list[ComparisonItemSummary] = Field(default_factory=list)


# --- User Preferences ---
class UserPreferenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: str
    language: str
    units: str
    show_advanced_details: bool
    updated_at: datetime


class UserPreferenceUpdateRequest(BaseModel):
    language: Literal["en", "ml"] = "en"
    units: Literal["metric"] = "metric"
    show_advanced_details: bool = False


# --- Authentication ---
class AuthUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: Optional[str] = None
    phone: Optional[str] = None
    display_name: Optional[str] = None
    email_verified: bool = False
    phone_verified: bool = False
    is_guest: bool = False
    created_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime
    user: AuthUserOut


class AuthRegisterRequest(BaseModel):
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=32)
    password: str = Field(min_length=8, max_length=128)
    display_name: Optional[str] = Field(default=None, max_length=120)


class AuthLoginRequest(BaseModel):
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=32)
    password: str = Field(min_length=1, max_length=128)


class AuthLinkContactRequest(BaseModel):
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=32)
    display_name: Optional[str] = Field(default=None, max_length=120)


class OTPSendRequest(BaseModel):
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=32)
    purpose: Literal["login", "register", "verify_contact"] = "login"


class OTPSendResponse(BaseModel):
    otp_id: str
    channel: Literal["email", "phone"]
    destination_masked: str
    purpose: Literal["login", "register", "verify_contact"]
    expires_in_seconds: int
    resend_after_seconds: int
    delivery_mode: Literal["smtp", "twilio", "dev_preview"]
    dev_preview_code: Optional[str] = None
    message: str


class OTPVerifyRequest(BaseModel):
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=32)
    secondary_email: Optional[str] = Field(default=None, max_length=255)
    secondary_phone: Optional[str] = Field(default=None, max_length=32)
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    purpose: Literal["login", "register", "verify_contact"] = "login"
    display_name: Optional[str] = Field(default=None, max_length=120)
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)


class OTPVerifyResponse(BaseModel):
    verified: bool
    channel: Literal["email", "phone"]
    message: str
    user: AuthUserOut
    access_token: Optional[str] = None
    token_type: str = "bearer"
    expires_at: Optional[datetime] = None
