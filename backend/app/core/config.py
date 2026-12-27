from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent
PROJECT_ROOT = BASE_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Label Intelligence API"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"

    # Database (blank -> local SQLite for frictionless MVP dev)
    DATABASE_URL: str = ""

    # Supabase
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "label-images"

    # Auth
    AUTH_MODE: str = "session"  # "session" | "dev" (local only) | "supabase"
    DEV_DEFAULT_USER_ID: str = "00000000-0000-0000-0000-000000000001"
    OTP_TTL_MINUTES: int = 10
    OTP_MAX_ATTEMPTS: int = 5
    OTP_RESEND_COOLDOWN_SECONDS: int = 30

    # Optional SMTP email OTP delivery
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True

    # Optional Twilio SMS OTP delivery
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_FROM_NUMBER: str = ""

    # AI Provider
    AI_PROVIDER: str = "local_fallback"  # "openai" | "local_fallback"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    # External barcode reference
    OPENFOODFACTS_USER_AGENT: str = "LabelReader/0.1 (contact: local-dev@example.com)"
    OPENFOODFACTS_TIMEOUT_SECONDS: float = 8.0

    # Security / CORS / Upload limits
    FRONTEND_URL: str = "http://localhost:3000"
    MAX_UPLOAD_MB: int = 10
    MAX_IMAGE_DIMENSION: int = 8000
    MIN_IMAGE_DIMENSION: int = 120
    RATE_LIMIT_PER_MINUTE: int = 30

    # Storage & OCR
    LOCAL_STORAGE_DIR: str = str(BASE_DIR / "storage" / "uploads")
    SEEDS_DIR: str = str(PROJECT_ROOT / "database" / "seeds")
    TESSERACT_CMD: str = ""

    @property
    def resolved_database_url(self) -> str:
        if self.DATABASE_URL.strip():
            return self.DATABASE_URL.strip()
        return f"sqlite:///{(BASE_DIR / 'label_intelligence.db').as_posix()}"

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_MB * 1024 * 1024

    @property
    def cors_origins(self) -> list[str]:
        origins = [o.strip() for o in self.FRONTEND_URL.split(",") if o.strip()]
        if self.ENVIRONMENT == "development":
            for local in ("http://localhost:3000", "http://127.0.0.1:3000"):
                if local not in origins:
                    origins.append(local)
        return origins


settings = Settings()
