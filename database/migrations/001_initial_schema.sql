-- AI Product Label Reader - Initial PostgreSQL / Supabase Schema
-- Uses UUID primary keys, explicit units/bases, source traceability, and indexes.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    barcode VARCHAR(64),
    name VARCHAR(255) NOT NULL,
    brand VARCHAR(255),
    category VARCHAR(120) DEFAULT 'packaged_food',
    source VARCHAR(64) NOT NULL DEFAULT 'scan',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);

CREATE TABLE IF NOT EXISTS scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    product_name_hint VARCHAR(255),
    brand_hint VARCHAR(255),
    status VARCHAR(32) NOT NULL DEFAULT 'created',
    original_ocr_text TEXT,
    corrected_text TEXT,
    ocr_confidence DOUBLE PRECISION,
    ocr_metadata JSONB DEFAULT '{}'::jsonb,
    extracted_barcode VARCHAR(64),
    allergen_text TEXT,
    serving_size_value DOUBLE PRECISION,
    serving_size_unit VARCHAR(16),
    language VARCHAR(16) NOT NULL DEFAULT 'en',
    ai_explanation JSONB,
    analysis_metadata JSONB,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_scans_user_id ON scans(user_id);
CREATE INDEX IF NOT EXISTS idx_scans_created_at ON scans(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_scans_product_id ON scans(product_id);

CREATE TABLE IF NOT EXISTS scan_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    storage_path VARCHAR(512) NOT NULL,
    mime_type VARCHAR(64) NOT NULL,
    file_size BIGINT NOT NULL,
    width INTEGER,
    height INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_scan_images_scan_id ON scan_images(scan_id);

CREATE TABLE IF NOT EXISTS evidence_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_code VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    publisher VARCHAR(255) NOT NULL,
    url TEXT,
    publication_date DATE,
    reviewed_at DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    canonical_name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    function VARCHAR(120) NOT NULL,
    category VARCHAR(120) DEFAULT 'ingredient',
    review_status VARCHAR(32) NOT NULL DEFAULT 'reviewed',
    last_reviewed DATE NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ingredients_canonical_name ON ingredients(canonical_name);

CREATE TABLE IF NOT EXISTS ingredient_aliases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    alias VARCHAR(255) NOT NULL,
    normalized_alias VARCHAR(255) NOT NULL,
    alias_type VARCHAR(32) NOT NULL CHECK (alias_type IN ('common_name', 'ins_code', 'e_code', 'synonym'))
);
CREATE INDEX IF NOT EXISTS idx_ingredient_aliases_normalized ON ingredient_aliases(normalized_alias);
CREATE INDEX IF NOT EXISTS idx_ingredient_aliases_ingredient_id ON ingredient_aliases(ingredient_id);

CREATE TABLE IF NOT EXISTS ingredient_sources (
    ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES evidence_sources(id) ON DELETE CASCADE,
    supporting_note TEXT,
    PRIMARY KEY (ingredient_id, source_id)
);

CREATE TABLE IF NOT EXISTS product_ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    ingredient_id UUID REFERENCES ingredients(id) ON DELETE SET NULL,
    display_order INTEGER NOT NULL,
    raw_text TEXT NOT NULL,
    matched_text VARCHAR(255),
    match_type VARCHAR(32) NOT NULL,
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    needs_review BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_product_ingredients_scan_id ON product_ingredients(scan_id);

CREATE TABLE IF NOT EXISTS nutrition_facts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    nutrient VARCHAR(120) NOT NULL,
    amount DOUBLE PRECISION NOT NULL,
    unit VARCHAR(16) NOT NULL,
    basis VARCHAR(32) NOT NULL CHECK (basis IN ('100g', '100ml', 'serving')),
    raw_text TEXT
);
CREATE INDEX IF NOT EXISTS idx_nutrition_facts_scan_id ON nutrition_facts(scan_id);

CREATE TABLE IF NOT EXISTS product_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    claim_text TEXT NOT NULL,
    claim_type VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_product_claims_scan_id ON product_claims(scan_id);

CREATE TABLE IF NOT EXISTS claim_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id UUID NOT NULL REFERENCES product_claims(id) ON DELETE CASCADE,
    status VARCHAR(32) NOT NULL CHECK (
        status IN ('Supported', 'Not supported', 'Contradicted', 'Insufficient information', 'Needs review')
    ),
    explanation TEXT NOT NULL,
    rule_id VARCHAR(64) NOT NULL,
    rule_version VARCHAR(32) NOT NULL,
    jurisdiction VARCHAR(64) NOT NULL,
    source_reference TEXT,
    assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id UUID PRIMARY KEY,
    language VARCHAR(16) NOT NULL DEFAULT 'en',
    units VARCHAR(16) NOT NULL DEFAULT 'metric',
    show_advanced_details BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comparisons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    title VARCHAR(255) DEFAULT 'Product Comparison',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_comparisons_user_id ON comparisons(user_id);

CREATE TABLE IF NOT EXISTS comparison_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    comparison_id UUID NOT NULL REFERENCES comparisons(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    scan_id UUID REFERENCES scans(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ai_explanation_cache (
    cache_key VARCHAR(128) PRIMARY KEY,
    language VARCHAR(16) NOT NULL DEFAULT 'en',
    provider VARCHAR(64) NOT NULL,
    response_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS barcode_lookup_cache (
    barcode VARCHAR(64) PRIMARY KEY,
    source VARCHAR(64) NOT NULL DEFAULT 'open_food_facts',
    payload_json JSONB NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
