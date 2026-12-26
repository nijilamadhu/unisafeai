from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.v1.endpoints import auth, comparisons, ingredients, products, scans, users
from app.core.config import settings
from app.core.database import SessionLocal, init_db
from app.schemas.api import HealthResponse
from app.services.ocr_service import is_tesseract_available
from app.services.seed_loader import load_knowledge_base_seeds

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with SessionLocal() as db:
        result = load_knowledge_base_seeds(db)
        if result["ingredients_added"] or result["sources_added"]:
            logger.info("Seeded curated knowledge base: %s", result)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "AI Product Label Reader API — deterministic OCR parsing, curated ingredient "
        "knowledge matching, nutrition math, versioned claim assessment, and grounded "
        "AI explanations."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.get("/health", response_model=HealthResponse, tags=["health"])
def health():
    db_status = "ok"
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    active_provider = (
        f"openai:{settings.OPENAI_MODEL}"
        if settings.AI_PROVIDER.lower() == "openai" and settings.OPENAI_API_KEY.strip()
        else "local_fallback"
    )
    return HealthResponse(
        status="ok" if db_status == "ok" else "degraded",
        version=settings.APP_VERSION,
        database=db_status,
        tesseract_available=is_tesseract_available(),
        ai_provider=active_provider,
        auth_mode=settings.AUTH_MODE,
    )


api_v1 = APIRouter(prefix="/api/v1")
api_v1.include_router(auth.router)
api_v1.include_router(scans.router)
api_v1.include_router(products.router)
api_v1.include_router(ingredients.router)
api_v1.include_router(comparisons.router)
api_v1.include_router(users.router)

app.include_router(api_v1)
