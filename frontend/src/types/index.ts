export type ClaimStatus =
  | "Supported"
  | "Not supported"
  | "Contradicted"
  | "Insufficient information"
  | "Needs review";

export type MatchType =
  | "exact_canonical"
  | "exact_alias"
  | "additive_code"
  | "fuzzy"
  | "unknown";

export interface HealthResponse {
  status: string;
  version: string;
  database: string;
  tesseract_available: boolean;
  ai_provider: string;
  auth_mode: string;
}

export interface ScanImage {
  id: string;
  mime_type: string;
  file_size: number;
  width?: number | null;
  height?: number | null;
  created_at: string;
}

export interface Scan {
  id: string;
  user_id: string;
  product_id?: string | null;
  product_name_hint?: string | null;
  brand_hint?: string | null;
  status: string;
  original_ocr_text?: string | null;
  corrected_text?: string | null;
  ocr_confidence?: number | null;
  ocr_metadata?: {
    engine?: string;
    lines?: { text: string; confidence: number | null }[];
    warning?: string | null;
  } | null;
  extracted_barcode?: string | null;
  allergen_text?: string | null;
  serving_size_value?: number | null;
  serving_size_unit?: string | null;
  language: string;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
  images: ScanImage[];
}

export interface ScanListItem {
  id: string;
  product_id?: string | null;
  product_name_hint?: string | null;
  brand_hint?: string | null;
  status: string;
  ocr_confidence?: number | null;
  extracted_barcode?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EvidenceSource {
  id: string;
  source_code: string;
  title: string;
  publisher: string;
  url?: string | null;
  publication_date?: string | null;
  reviewed_at: string;
}

export interface IngredientDetail {
  id: string;
  canonical_name: string;
  description: string;
  function: string;
  category: string;
  review_status: string;
  last_reviewed: string;
  aliases: { alias: string; alias_type: string }[];
  sources: EvidenceSource[];
}

export interface ReportIngredientItem {
  display_order: number;
  raw_text: string;
  matched_text?: string | null;
  canonical_name?: string | null;
  function?: string | null;
  description?: string | null;
  match_type: MatchType;
  confidence: number;
  needs_review: boolean;
  review_status?: string | null;
  last_reviewed?: string | null;
  source_codes: string[];
}

export interface ReportNutritionItem {
  nutrient: string;
  amount: number;
  unit: string;
  basis: string;
  per_serving_amount?: number | null;
  per_serving_unit?: string | null;
  raw_text?: string | null;
}

export interface ReportClaimItem {
  claim_text: string;
  claim_type: string;
  status: ClaimStatus;
  explanation: string;
  rule_id: string;
  rule_version: string;
  jurisdiction: string;
  source_reference?: string | null;
  assessed_at: string;
}

export interface AIExplanation {
  summary: string;
  ingredient_highlights: { title: string; detail: string; source_codes: string[] }[];
  nutrition_note: string;
  uncertainty_notes: string[];
  disclaimer: string;
  provider: string;
  language: string;
  cited_source_codes: string[];
}

export interface ScanReport {
  scan_id: string;
  product_id?: string | null;
  product_name: string;
  brand?: string | null;
  status: string;
  scan_date: string;
  ocr_confidence?: number | null;
  ocr_warning?: string | null;
  original_ocr_text?: string | null;
  corrected_text?: string | null;
  extracted_barcode?: string | null;
  allergen_text?: string | null;
  allergen_warning?: string | null;
  serving_size_value?: number | null;
  serving_size_unit?: string | null;
  matched_ingredients: ReportIngredientItem[];
  unknown_ingredients: ReportIngredientItem[];
  nutrition_facts: ReportNutritionItem[];
  claims: ReportClaimItem[];
  sources: EvidenceSource[];
  ai_explanation?: AIExplanation | null;
  rule_registry_version: string;
  analysed_at?: string | null;
  disclaimer: string;
}

export interface ProductDetail {
  id: string;
  barcode?: string | null;
  name: string;
  brand?: string | null;
  category: string;
  source: string;
  updated_at: string;
  scans: ScanListItem[];
}

export interface BarcodeLookupResult {
  barcode: string;
  found: boolean;
  source: string;
  cached: boolean;
  product_name?: string | null;
  brands?: string | null;
  ingredients_text?: string | null;
  allergens?: string | null;
  nutriments: Record<string, number | string>;
  notice: string;
}

export interface ComparisonResponse {
  id: string;
  title: string;
  created_at: string;
  items: {
    scan_id: string;
    product_name: string;
    brand?: string | null;
    ingredient_count: number;
    unknown_count: number;
    nutrition_facts: ReportNutritionItem[];
  }[];
}

export interface UserPreferences {
  user_id: string;
  language: "en" | "ml";
  units: "metric";
  show_advanced_details: boolean;
  updated_at: string;
}

export interface AuthUser {
  id: string;
  email?: string | null;
  phone?: string | null;
  display_name?: string | null;
  email_verified?: boolean;
  phone_verified?: boolean;
  is_guest: boolean;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: AuthUser;
}

export type OTPPurpose = "login" | "register" | "verify_contact";

export interface OTPSendResponse {
  otp_id: string;
  channel: "email" | "phone";
  destination_masked: string;
  purpose: OTPPurpose;
  expires_in_seconds: number;
  resend_after_seconds: number;
  delivery_mode: "smtp" | "twilio" | "dev_preview";
  dev_preview_code?: string | null;
  message: string;
}

export interface OTPVerifyResponse {
  verified: boolean;
  channel: "email" | "phone";
  message: string;
  user: AuthUser;
  access_token?: string | null;
  token_type: string;
  expires_at?: string | null;
}
