# Database Schema

All primary keys use UUIDs (except natural keys such as `user_preferences.user_id`, `ai_explanation_cache.cache_key`, and `barcode_lookup_cache.barcode`).

## Core Tables

| Table | Purpose |
| --- | --- |
| `products` | Saved packaged food/beverage products (`barcode`, `name`, `brand`, `category`, `source`) |
| `scans` | User scan lifecycle records (`original_ocr_text` kept separate from `corrected_text`, `ocr_confidence`, `status`) |
| `scan_images` | Metadata for private uploaded label images (`storage_path`, `mime_type`, `file_size`, `width`, `height`) |
| `ingredients` | Curated canonical ingredient entries (`canonical_name`, `description`, `function`, `review_status`, `last_reviewed`) |
| `ingredient_aliases` | Lookup aliases including common names, INS codes, and E-codes (`normalized_alias` indexed) |
| `product_ingredients` | Ordered parsed ingredients linked to a scan/product with `match_type`, `confidence`, and `needs_review` |
| `nutrition_facts` | Numeric nutrition values with explicit `unit` and `basis` (`100g`, `100ml`, `serving`) |
| `product_claims` | Marketing claims extracted from package text or manually confirmed |
| `claim_assessments` | Versioned deterministic rule results (`status`, `explanation`, `rule_id`, `rule_version`, `jurisdiction`, `source_reference`) |
| `evidence_sources` | Cited reference documents with `publisher`, `url`, `publication_date`, and `reviewed_at` |
| `ingredient_sources` | Many-to-many join between ingredients and evidence sources with supporting notes |
| `user_preferences` | Per-user `language`, `units`, and display settings |
| `comparisons` | Saved side-by-side comparison sets owned by a user |
| `comparison_items` | Products or scans included in a comparison |
| `ai_explanation_cache` | Hash-keyed cache of validated AI explanation JSON payloads |
| `barcode_lookup_cache` | Cached Open Food Facts v3 lookups to limit external calls |

## Migration & Security Files

- `database/migrations/001_initial_schema.sql`: PostgreSQL tables, foreign keys, constraints, and indexes.
- `database/migrations/002_rls_and_storage.sql`: Row Level Security (RLS) policies and private Supabase Storage bucket policies.
