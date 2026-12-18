from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "AgriCast AI Forecasting API"
    api_v1_prefix: str = "/api/v1"
    cors_origins: list[str] = ["http://localhost:3000"]
    panel_parquet_path: Path = Path("artifacts/crop_panel.parquet")
    features_parquet_path: Path = Path("artifacts/crop_features.parquet")
    forecasts_parquet_path: Path = Path("artifacts/forecasts.parquet")
    backtest_parquet_path: Path = Path("artifacts/backtest_metrics.parquet")
    models_dir: Path = Path("artifacts/models")
    model_version: str = "lgbm-quantile-v1.0"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()