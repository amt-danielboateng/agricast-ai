from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    app_name: str
    model_version: str
    panel_available: bool
    forecasts_available: bool


class EntityItem(BaseModel):
    country_or_area: str
    is_aggregate: bool
    crop_count: int
    min_year: int
    max_year: int


class CropItem(BaseModel):
    category: str
    min_year: int
    max_year: int
    record_count: int


class HistoricalPoint(BaseModel):
    year: int
    area_ha: float | None = None
    yield_hg_ha: float | None = None
    production_tonnes: float | None = None
    footnotes: str | None = None


class HistoryResponse(BaseModel):
    country_or_area: str
    is_aggregate: bool
    category: str
    points: list[HistoricalPoint]


class ForecastPoint(BaseModel):
    year: int
    yield_p10: float
    yield_p50: float
    yield_p90: float
    area_ha_projected: float
    production_p10: float
    production_p50: float
    production_p90: float


class FeatureDriver(BaseModel):
    feature: str
    label: str
    shap_value: float


class ModelMetrics(BaseModel):
    smape: float
    mae_hg_ha: float
    coverage_p10_p90: float
    official_record_pct: float


class ForecastResponse(BaseModel):
    country_or_area: str
    is_aggregate: bool
    category: str
    horizon: int
    model_version: str
    history: list[HistoricalPoint]
    forecast: list[ForecastPoint]
    metrics: ModelMetrics
    drivers: list[FeatureDriver]


class SimulateRequest(BaseModel):
    country_or_area: str = Field(..., min_length=1)
    category: str = Field(..., min_length=1)
    horizon: int = Field(3, ge=1, le=5)
    area_adjustment_pct: float = Field(
        0.0,
        ge=-80.0,
        le=200.0,
        description="Percentage change applied to projected Area Harvested (Ha)",
    )


class SimulateResponse(BaseModel):
    country_or_area: str
    category: str
    horizon: int
    area_adjustment_pct: float
    simulated_forecast: list[ForecastPoint]

class BacktestCutoffPoint(BaseModel):
    horizon: int
    cutoff_year: int
    n_test: int
    mae_hg_ha: float
    smape: float
    coverage_p10_p90: float


class BacktestHorizonSummary(BaseModel):
    horizon: int
    cutoff_count: int
    mean_mae_hg_ha: float
    mean_smape: float
    mean_coverage_p10_p90: float


class BacktestResponse(BaseModel):
    model_version: str
    summaries: list[BacktestHorizonSummary]
    cutoffs: list[BacktestCutoffPoint]


class SimulateRequest(BaseModel):
    country_or_area: str = Field(..., min_length=1)
    category: str = Field(..., min_length=1)
    horizon: int = Field(3, ge=1, le=5)
    area_adjustment_pct: float = Field(
        0.0,
        ge=-80.0,
        le=200.0,
        description="Percentage change applied to projected Area Harvested (Ha)",
    )
    use_live_model: bool = Field(
        True,
        description="Re-score trained LightGBM quantile models with adjusted area features when available",
    )


class SimulateResponse(BaseModel):
    country_or_area: str
    category: str
    horizon: int
    area_adjustment_pct: float
    simulation_engine: str
    simulated_forecast: list[ForecastPoint]