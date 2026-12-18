from fastapi import APIRouter, HTTPException, Query
from app.models.schemas import ForecastResponse, SimulateRequest, SimulateResponse
from app.services.forecaster import ForecastService

router = APIRouter(prefix="/forecast", tags=["forecast"])
forecaster = ForecastService()


@router.get("", response_model=ForecastResponse)
def get_forecast(
    country_or_area: str = Query(..., min_length=1),
    category: str = Query(..., min_length=1),
    horizon: int = Query(3, ge=1, le=5),
) -> ForecastResponse:
    result = forecaster.get_baseline_forecast(
        country_or_area=country_or_area, category=category, horizon=horizon
    )
    if result is None:
        raise HTTPException(
            status_code=404,
            detail=f"No forecast series available for '{country_or_area}' and '{category}'.",
        )
    return result


@router.post("/simulate", response_model=SimulateResponse)
def simulate_forecast(req: SimulateRequest) -> SimulateResponse:
    result = forecaster.simulate_scenario(req)
    if result is None:
        raise HTTPException(
            status_code=404,
            detail=f"Cannot simulate scenario: no series for '{req.country_or_area}' and '{req.category}'.",
        )
    return result