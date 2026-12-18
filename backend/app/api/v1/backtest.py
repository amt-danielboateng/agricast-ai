from fastapi import APIRouter, Query
from app.models.schemas import BacktestResponse
from app.services.forecaster import ForecastService

router = APIRouter(prefix="/backtest", tags=["backtest"])
forecaster = ForecastService()


@router.get("", response_model=BacktestResponse)
def get_backtest(
    country_or_area: str | None = Query(default=None),
    category: str | None = Query(default=None),
    horizon: int | None = Query(default=None, ge=1, le=5),
) -> BacktestResponse:
    return forecaster.get_backtest_metrics(
        country_or_area=country_or_area,
        category=category,
        horizon=horizon,
    )