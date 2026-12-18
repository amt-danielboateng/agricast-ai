from fastapi import APIRouter
from app.api.v1 import backtest, forecast, health, history, metadata

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(metadata.router)
api_router.include_router(history.router)
api_router.include_router(forecast.router)
api_router.include_router(backtest.router)