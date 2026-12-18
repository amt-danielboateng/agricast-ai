from fastapi import APIRouter, HTTPException, Query
from app.models.schemas import HistoryResponse
from app.services.analytics import AnalyticsService

router = APIRouter(prefix="/history", tags=["history"])
analytics = AnalyticsService()


@router.get("", response_model=HistoryResponse)
def get_history(
    country_or_area: str = Query(..., min_length=1),
    category: str = Query(..., min_length=1),
) -> HistoryResponse:
    result = analytics.get_history(country_or_area=country_or_area, category=category)
    if result is None:
        raise HTTPException(
            status_code=404,
            detail=f"No historical series found for '{country_or_area}' and '{category}'.",
        )
    return result