from fastapi import APIRouter
from app.core.config import settings
from app.core.db import parquet_exists
from app.models.schemas import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        model_version=settings.model_version,
        panel_available=parquet_exists(settings.panel_parquet_path),
        forecasts_available=parquet_exists(settings.forecasts_parquet_path),
    )