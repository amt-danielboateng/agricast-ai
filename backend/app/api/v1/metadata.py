from fastapi import APIRouter, Query
from app.models.schemas import CropItem, EntityItem
from app.services.analytics import AnalyticsService

router = APIRouter(prefix="/metadata", tags=["metadata"])
analytics = AnalyticsService()


@router.get("/entities", response_model=list[EntityItem])
def get_entities(
    include_aggregates: bool = Query(
        False, description="Include FAO regional '+' aggregates alongside countries"
    ),
) -> list[EntityItem]:
    return analytics.list_entities(include_aggregates=include_aggregates)


@router.get("/crops", response_model=list[CropItem])
def get_crops(country_or_area: str = Query(..., min_length=1)) -> list[CropItem]:
    return analytics.list_crops(country_or_area=country_or_area)