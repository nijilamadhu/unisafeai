# AI Product Label Reader (`label-intelligence`)

A responsive web application / PWA blueprint implementation that reads packaged food & beverage labels from photos, extracts text via OCR, lets users manually inspect and correct OCR errors, matches ingredients against a curated knowledge base with traceable sources, calculates nutrition values deterministically, checks marketing claims using a versioned rule registry, and generates plain-language explanations with an AI provider abstraction.

> **Core design rule:** The curated knowledge base and deterministic rule engine are the **source of truth**. AI is strictly an explanation layer that simplifies, summarizes, or translates verified findings—it must never invent ingredient facts, regulatory thresholds, approvals, or citations.

## Repository Structure

```text
label-intelligence/
├── frontend/                  # Next.js (App Router), TypeScript, Tailwind CSS, Lucide
│   ├── src/app/               # Landing, Auth, Dashboard, Scan, Text Review, Report, Product, Compare, History, Settings
│   ├── src/components/        # UI primitives, scanner, analysis report, layout
│   ├── src/lib/               # Typed API client, Supabase helper, formatting utils
│   └── src/types/             # Shared TypeScript interfaces
├── backend/                   # Python, FastAPI, Pydantic v2, SQLAlchemy, Tesseract OCR
│   ├── app/
│   │   ├── main.py            # FastAPI entrypoint, CORS, security headers, health check
│   │   ├── core/              # Settings, auth/ownership security, database session
│   │   ├── api/v1/endpoints/  # scans, products, ingredients, comparisons, users
│   │   ├── models/            # SQLAlchemy ORM models (PostgreSQL / SQLite dev compatible)
│   │   ├── schemas/           # Pydantic request/response & AI output schemas
│   │   ├── services/          # Image validation, OCR, parser, matcher, nutrition math, claims, Open Food Facts
│   │   ├── ai/                # AIProvider interface, OpenAI + local deterministic fallback, prompts
│   │   └── tests/             # Pytest suite (validation, parser, matcher, nutrition, claims, access control)
│   └── requirements.txt
├── database/
│   ├── migrations/            # Supabase PostgreSQL schema + RLS policies + storage rules
│   └── seeds/                 # Curated ingredients, aliases/INS/E-codes & evidence sources
└── docs/
    ├── architecture.md
    ├── api-specification.md
    └── database-schema.md
```

## Quick Start (Local Development)

### Prerequisites
- **Python 3.11+** (3.12 recommended)
- **Node.js LTS** (includes `npm`)
- **Git**
- **Tesseract OCR** binary (required for live image OCR; manual text entry/review also works without it)
  - Windows: `winget install UB-Mannheim.TesseractOCR`
  - macOS: `brew install tesseract`
  - Ubuntu/Debian: `sudo apt install tesseract-ocr`

### 1. Backend API (FastAPI)

```powershell
cd backend
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

- Health check: http://localhost:8000/health
- Interactive Swagger docs: http://localhost:8000/docs

By default (when `DATABASE_URL` is blank), the backend uses a local SQLite database (`label_intelligence.db`), seeds the curated knowledge base automatically on startup, and stores uploaded images privately in `backend/storage/uploads/`. For production, configure `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Frontend (Next.js)

```powershell
cd frontend
npm install
Copy-Item .env.local.example .env.local
npm run dev
```

- Web app: http://localhost:3000

### 3. Running Tests

```powershell
cd backend
pytest -v
```

### 4. Supabase Database Setup (Optional / Production)

1. Create a Supabase project.
2. Run `database/migrations/001_initial_schema.sql` in the SQL Editor.
3. Run `database/migrations/002_rls_and_storage.sql` to enable Row Level Security and private storage policies.
4. Load the curated seed data via `python -m app.services.seed_loader` (with `DATABASE_URL` configured) or run `database/seeds/seed_knowledge_base.sql`.

## Key Safety & Trust Principles

- **Facts vs. Interpretations:** Printed package text, nutrition values, and allergen lines are shown separately from app-generated explanations.
- **Honest Uncertainty:** Unknown or ambiguous ingredients are labeled `Unknown / needs review`. Missing evidence is never treated as proof that a claim is false or an ingredient is harmful.
- **Traceable Rules:** Marketing claim checks use a versioned rule registry with status values `Supported`, `Not supported`, `Contradicted`, `Insufficient information`, and `Needs review`.
- **No Unverified Regulatory Thresholds:** India FSSAI claim thresholds are marked as requiring official verification before hard-coding; verify current amendments at https://www.fssai.gov.in/.
- **Privacy & Security:** Magic-byte image validation, file-size and dimension limits, private storage, ownership checks on every scan endpoint, rate limiting, no raw secrets in frontend code, and scan deletion controls.

## Deployment Targets

- **Frontend:** Vercel (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- **Backend:** Render (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`, CORS set to `FRONTEND_URL`)
- **Database / Auth / Storage:** Supabase PostgreSQL + Auth + private Storage bucket (`label-images`)

## Official References

- Next.js: https://nextjs.org/docs
- FastAPI: https://fastapi.tiangolo.com/
- Supabase: https://supabase.com/docs
- Tesseract OCR: https://tesseract-ocr.github.io/
- Open Food Facts API: https://openfoodfacts.github.io/openfoodfacts-server/api/
- OpenAI API: https://platform.openai.com/docs
- Google Gemini API: https://ai.google.dev/gemini-api/docs
- FSSAI: https://www.fssai.gov.in/
