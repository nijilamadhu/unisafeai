# Backend API Specification

Base URL (local): `http://localhost:8000`
Interactive OpenAPI docs: `http://localhost:8000/docs`

## Authentication

- **Production:** Send `Authorization: Bearer <supabase_access_token>`.
- **Local Development (`AUTH_MODE=dev`):** Requests automatically authenticate against a deterministic local demo user unless an `X-Dev-User-Id` header is provided (used in automated access-control tests and multi-user local testing).

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Service health, DB status, OCR binary availability, AI provider mode |
| `POST` | `/api/v1/scans` | Create a new scan record |
| `POST` | `/api/v1/scans/{id}/upload` | Upload JPEG/PNG/WebP label image (magic-byte validated) |
| `POST` | `/api/v1/scans/{id}/extract` | Run preprocessing + OCR extraction (returns `202 Accepted` with status/polling) |
| `GET` | `/api/v1/scans/{id}` | Get scan record, processing status, OCR text & confidence |
| `PATCH` | `/api/v1/scans/{id}/text` | Save user-corrected OCR text (preserves `original_ocr_text`) |
| `POST` | `/api/v1/scans/{id}/analyse` | Parse text, match ingredients, compute nutrition, assess claims, generate AI explanation |
| `GET` | `/api/v1/scans/{id}/report` | Retrieve the completed structured analysis report |
| `DELETE` | `/api/v1/scans/{id}` | Delete a scan record and its private uploaded image |
| `GET` | `/api/v1/products/{id}` | Get saved product details and associated scans |
| `GET` | `/api/v1/products/barcode/{code}` | Optional Open Food Facts v3 barcode lookup (cached) |
| `GET` | `/api/v1/ingredients/search?q=...` | Search curated ingredient knowledge base |
| `GET` | `/api/v1/ingredients/{id}` | Get ingredient details, aliases, and cited evidence sources |
| `POST` | `/api/v1/comparisons` | Create/retrieve side-by-side comparison of selected scans/products |
| `GET` | `/api/v1/users/history` | List current user's scans (paginated) |
| `GET` | `/api/v1/users/preferences` | Read current user preferences |
| `PUT` | `/api/v1/users/preferences` | Update current user preferences |

## Status Values

- **Scan statuses:** `created`, `uploaded`, `extracting`, `extracted`, `ocr_failed`, `text_corrected`, `analysing`, `completed`, `analysis_failed`
- **Match types:** `exact_canonical`, `exact_alias`, `additive_code`, `fuzzy`, `unknown`
- **Claim assessment statuses:** `Supported`, `Not supported`, `Contradicted`, `Insufficient information`, `Needs review`
