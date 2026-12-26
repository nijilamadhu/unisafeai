from collections.abc import Generator
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from app.core.config import settings


class Base(DeclarativeBase):
    pass


def _build_engine():
    db_url = settings.resolved_database_url
    connect_args = {}
    if db_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
    engine = create_engine(db_url, connect_args=connect_args, pool_pre_ping=True)
    if db_url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
    return engine


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_sqlite_migrations() -> None:
    """Safely add new columns to existing local SQLite tables without data loss."""
    if not settings.resolved_database_url.startswith("sqlite"):
        return
    with engine.begin() as conn:
        cols = {
            row[1]
            for row in conn.exec_driver_sql("PRAGMA table_info(users)").fetchall()
        }
        if cols:
            if "email_verified" not in cols:
                conn.exec_driver_sql(
                    "ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT 0"
                )
            if "phone_verified" not in cols:
                conn.exec_driver_sql(
                    "ALTER TABLE users ADD COLUMN phone_verified BOOLEAN NOT NULL DEFAULT 0"
                )


def init_db() -> None:
    # Ensure ORM models are imported before creating tables
    from app.models import entities  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_migrations()
