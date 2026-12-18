from app.core.config import settings
from app.core.db import parquet_exists, query_parquet
from app.models.schemas import CropItem, EntityItem, HistoricalPoint, HistoryResponse


class AnalyticsService:
    def list_entities(self, include_aggregates: bool = False) -> list[EntityItem]:
        if not parquet_exists(settings.panel_parquet_path):
            return []

        path = str(settings.panel_parquet_path)
        where_clause = "" if include_aggregates else "WHERE NOT is_aggregate"
        sql = f"""
            SELECT
                country_or_area,
                BOOL_OR(is_aggregate) AS is_aggregate,
                COUNT(DISTINCT category) AS crop_count,
                MIN(year) AS min_year,
                MAX(year) AS max_year
            FROM read_parquet(?)
            {where_clause}
            GROUP BY country_or_area
            ORDER BY country_or_area ASC
        """
        rows = query_parquet(sql, [path])
        return [EntityItem(**r) for r in rows]

    def list_crops(self, country_or_area: str) -> list[CropItem]:
        if not parquet_exists(settings.panel_parquet_path):
            return []

        path = str(settings.panel_parquet_path)
        sql = """
            SELECT
                category,
                MIN(year) AS min_year,
                MAX(year) AS max_year,
                COUNT(*) AS record_count
            FROM read_parquet(?)
            WHERE country_or_area = ?
            GROUP BY category
            ORDER BY category ASC
        """
        rows = query_parquet(sql, [path, country_or_area])
        return [CropItem(**r) for r in rows]

    def get_history(self, country_or_area: str, category: str) -> HistoryResponse | None:
        if not parquet_exists(settings.panel_parquet_path):
            return None

        path = str(settings.panel_parquet_path)
        sql = """
            SELECT
                year,
                is_aggregate,
                area_ha,
                yield_hg_ha,
                production_tonnes,
                footnotes
            FROM read_parquet(?)
            WHERE country_or_area = ? AND category = ?
            ORDER BY year ASC
        """
        rows = query_parquet(sql, [path, country_or_area, category])
        if not rows:
            return None

        is_agg = bool(rows[0]["is_aggregate"])
        points = [
            HistoricalPoint(
                year=r["year"],
                area_ha=r["area_ha"],
                yield_hg_ha=r["yield_hg_ha"],
                production_tonnes=r["production_tonnes"],
                footnotes=r["footnotes"],
            )
            for r in rows
        ]
        return HistoryResponse(
            country_or_area=country_or_area,
            is_aggregate=is_agg,
            category=category,
            points=points,
        )