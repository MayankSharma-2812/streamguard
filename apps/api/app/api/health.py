from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from redis import Redis
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db

router = APIRouter(tags=["health"])
DbSession = Annotated[Session, Depends(get_db)]


@router.get("/health")
@router.get("/api/v1/health")
def health() -> dict[str, str]:
    """Liveness check confirming the API process is running."""
    return {"status": "ok", "environment": settings.app_env}


@router.get("/ready")
@router.get("/api/v1/ready")
def readiness(response: Response, db: DbSession) -> dict[str, str]:
    """Readiness check verifying PostgreSQL and Redis connectivity."""
    db_status = "ok"
    redis_status = "ok"

    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "unavailable"

    try:
        client = Redis.from_url(settings.redis_url, socket_connect_timeout=1)
        client.ping()
        client.close()
    except Exception:
        redis_status = "unavailable"

    overall = "ready" if db_status == "ok" and redis_status == "ok" else "degraded"
    if overall != "ready":
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return {"status": overall, "database": db_status, "redis": redis_status}
