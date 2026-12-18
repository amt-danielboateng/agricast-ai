from __future__ import annotations

import argparse
from pathlib import Path
import time
import duckdb


def build_features_parquet(
    input_parquet: Path,
    output_parquet: Path,
    threads: int | None = None,
) -> None:
    if not input_parquet.exists():
        raise FileNotFoundError(f"Input panel Parquet not found: {input_parquet}")

    output_parquet.parent.mkdir(parents=True, exist_ok=True)
    start_time = time.perf_counter()

    con = duckdb.connect(database=":memory:")
    try:
        if threads is not None and threads > 0:
            con.execute(f"PRAGMA threads={threads};")

        in_path_sql = str(input_parquet.resolve()).replace("'", "''")
        out_path_sql = str(output_parquet.resolve()).replace("'", "''")

        # 1. Load wide panel and detect whether consecutive calendar years are unbroken
        con.execute(
            f"""
            CREATE OR REPLACE TEMP TABLE panel_ordered AS
            SELECT
                country_or_area,
                COALESCE(is_aggregate, FALSE) AS is_aggregate,
                category,
                year,
                CAST(area_ha AS DOUBLE) AS area_ha,
                CAST(yield_hg_ha AS DOUBLE) AS yield_hg_ha,
                CAST(yield_tonnes_ha AS DOUBLE) AS yield_tonnes_ha,
                CAST(production_tonnes AS DOUBLE) AS production_tonnes,
                footnotes,
                LAG(year, 1) OVER w AS prev_year_1,
                year - LAG(year, 1) OVER w AS year_gap_1,
                LAG(year, 2) OVER w AS prev_year_2,
                LAG(year, 3) OVER w AS prev_year_3,
                LAG(year, 5) OVER w AS prev_year_5,
                ROW_NUMBER() OVER w AS series_obs_idx
            FROM read_parquet('{in_path_sql}')
            WHERE country_or_area IS NOT NULL
              AND category IS NOT NULL
              AND year IS NOT NULL
            WINDOW w AS (
                PARTITION BY country_or_area, category
                ORDER BY year ASC
            );
            """
        )

        # 2. Compute strictly leakage-free lags (t-1, t-2, t-3, t-5),
        #    prior-year rolling windows (strictly ROWS BETWEEN k PRECEDING AND 1 PRECEDING),
        #    growth/delta ratios, and multi-horizon targets (t+1, t+3, t+5) for supervised training.
        con.execute(
            """
            CREATE OR REPLACE TEMP TABLE engineered_features AS
            WITH base_lags AS (
                SELECT
                    *,
                    -- Strict prior-year lags (only valid when exact calendar lag matches)
                    CASE
                        WHEN LAG(year, 1) OVER w = year - 1
                        THEN LAG(yield_hg_ha, 1) OVER w
                    END AS yield_lag_1,
                    CASE
                        WHEN LAG(year, 2) OVER w = year - 2
                        THEN LAG(yield_hg_ha, 2) OVER w
                    END AS yield_lag_2,
                    CASE
                        WHEN LAG(year, 3) OVER w = year - 3
                        THEN LAG(yield_hg_ha, 3) OVER w
                    END AS yield_lag_3,
                    CASE
                        WHEN LAG(year, 5) OVER w = year - 5
                        THEN LAG(yield_hg_ha, 5) OVER w
                    END AS yield_lag_5,

                    CASE
                        WHEN LAG(year, 1) OVER w = year - 1
                        THEN LAG(area_ha, 1) OVER w
                    END AS area_ha_lag_1,
                    CASE
                        WHEN LAG(year, 2) OVER w = year - 2
                        THEN LAG(area_ha, 2) OVER w
                    END AS area_ha_lag_2,
                    CASE
                        WHEN LAG(year, 3) OVER w = year - 3
                        THEN LAG(area_ha, 3) OVER w
                    END AS area_ha_lag_3,

                    CASE
                        WHEN LAG(year, 1) OVER w = year - 1
                        THEN LAG(production_tonnes, 1) OVER w
                    END AS prod_tonnes_lag_1,
                    CASE
                        WHEN LAG(year, 2) OVER w = year - 2
                        THEN LAG(production_tonnes, 2) OVER w
                    END AS prod_tonnes_lag_2,

                    -- Strictly prior observations (1 PRECEDING) so current-year target never leaks
                    LAG(yield_hg_ha, 1) OVER w AS prior_yield_1,
                    LAG(area_ha, 1) OVER w AS prior_area_1,
                    LAG(production_tonnes, 1) OVER w AS prior_prod_1,

                    -- Future targets for supervised horizon training (exact calendar year match)
                    CASE
                        WHEN LEAD(year, 1) OVER w = year + 1
                        THEN LEAD(yield_hg_ha, 1) OVER w
                    END AS target_yield_h1,
                    CASE
                        WHEN LEAD(year, 3) OVER w = year + 3
                        THEN LEAD(yield_hg_ha, 3) OVER w
                    END AS target_yield_h3,
                    CASE
                        WHEN LEAD(year, 5) OVER w = year + 5
                        THEN LEAD(yield_hg_ha, 5) OVER w
                    END AS target_yield_h5,

                    CASE
                        WHEN LEAD(year, 1) OVER w = year + 1
                        THEN LEAD(area_ha, 1) OVER w
                    END AS target_area_h1,
                    CASE
                        WHEN LEAD(year, 3) OVER w = year + 3
                        THEN LEAD(area_ha, 3) OVER w
                    END AS target_area_h3,
                    CASE
                        WHEN LEAD(year, 5) OVER w = year + 5
                        THEN LEAD(area_ha, 5) OVER w
                    END AS target_area_h5
                FROM panel_ordered
                WINDOW w AS (
                    PARTITION BY country_or_area, category
                    ORDER BY year ASC
                )
            ),
            rolling_stats AS (
                SELECT
                    *,
                    -- Rolling stats strictly over prior 3 observations (t-3 .. t-1)
                    AVG(prior_yield_1) OVER w3 AS yield_roll3_mean,
                    STDDEV_SAMP(prior_yield_1) OVER w3 AS yield_roll3_std,
                    MIN(prior_yield_1) OVER w3 AS yield_roll3_min,
                    MAX(prior_yield_1) OVER w3 AS yield_roll3_max,

                    -- Rolling stats strictly over prior 5 observations (t-5 .. t-1)
                    AVG(prior_yield_1) OVER w5 AS yield_roll5_mean,
                    STDDEV_SAMP(prior_yield_1) OVER w5 AS yield_roll5_std,
                    MIN(prior_yield_1) OVER w5 AS yield_roll5_min,
                    MAX(prior_yield_1) OVER w5 AS yield_roll5_max,

                    -- Rolling stats strictly over prior 10 observations (t-10 .. t-1)
                    AVG(prior_yield_1) OVER w10 AS yield_roll10_mean,
                    STDDEV_SAMP(prior_yield_1) OVER w10 AS yield_roll10_std,

                    -- Area harvested rolling baseline over prior 3 & 5 observations
                    AVG(prior_area_1) OVER w3 AS area_ha_roll3_mean,
                    AVG(prior_area_1) OVER w5 AS area_ha_roll5_mean,

                    -- Expanding historical mean & count strictly prior to current row
                    AVG(prior_yield_1) OVER w_exp AS yield_expanding_mean,
                    COUNT(prior_yield_1) OVER w_exp AS prior_yield_obs_count
                FROM base_lags
                WINDOW
                    w3 AS (
                        PARTITION BY country_or_area, category
                        ORDER BY year ASC
                        ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
                    ),
                    w5 AS (
                        PARTITION BY country_or_area, category
                        ORDER BY year ASC
                        ROWS BETWEEN 4 PRECEDING AND CURRENT ROW
                    ),
                    w10 AS (
                        PARTITION BY country_or_area, category
                        ORDER BY year ASC
                        ROWS BETWEEN 9 PRECEDING AND CURRENT ROW
                    ),
                    w_exp AS (
                        PARTITION BY country_or_area, category
                        ORDER BY year ASC
                        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
                    )
            )
            SELECT
                country_or_area,
                is_aggregate,
                category,
                year,
                footnotes,

                -- Current-year observed series (keep for evaluation / inference context)
                yield_hg_ha,
                yield_tonnes_ha,
                area_ha,
                production_tonnes,

                -- Lag features
                yield_lag_1,
                yield_lag_2,
                yield_lag_3,
                yield_lag_5,
                area_ha_lag_1,
                area_ha_lag_2,
                area_ha_lag_3,
                prod_tonnes_lag_1,
                prod_tonnes_lag_2,

                -- Rolling & expanding features (computed strictly from prior observations)
                yield_roll3_mean,
                yield_roll3_std,
                yield_roll3_min,
                yield_roll3_max,
                yield_roll5_mean,
                yield_roll5_std,
                yield_roll5_min,
                yield_roll5_max,
                yield_roll10_mean,
                yield_roll10_std,
                area_ha_roll3_mean,
                area_ha_roll5_mean,
                yield_expanding_mean,
                prior_yield_obs_count,

                -- Year-over-year & structural deltas (using lagged values so no target leakage)
                (yield_lag_1 - yield_lag_2) AS yield_diff_lag1_lag2,
                CASE
                    WHEN yield_lag_2 IS NOT NULL AND yield_lag_2 <> 0 AND yield_lag_1 IS NOT NULL
                    THEN ((yield_lag_1 - yield_lag_2) / ABS(yield_lag_2)) * 100.0
                END AS yield_yoy_pct_lag1,

                CASE
                    WHEN yield_roll5_mean IS NOT NULL AND yield_roll5_mean <> 0 AND yield_lag_1 IS NOT NULL
                    THEN ((yield_lag_1 - yield_roll5_mean) / ABS(yield_roll5_mean)) * 100.0
                END AS yield_vs_roll5_pct_lag1,

                CASE
                    WHEN yield_roll5_mean IS NOT NULL AND yield_roll5_mean <> 0 AND yield_roll5_std IS NOT NULL
                    THEN yield_roll5_std / ABS(yield_roll5_mean)
                END AS yield_cv_roll5,

                CASE
                    WHEN area_ha_lag_2 IS NOT NULL AND area_ha_lag_2 <> 0 AND area_ha_lag_1 IS NOT NULL
                    THEN ((area_ha_lag_1 - area_ha_lag_2) / ABS(area_ha_lag_2)) * 100.0
                END AS area_ha_yoy_pct_lag1,

                CASE
                    WHEN area_ha_roll5_mean IS NOT NULL AND area_ha_roll5_mean <> 0 AND area_ha_lag_1 IS NOT NULL
                    THEN ((area_ha_lag_1 - area_ha_roll5_mean) / ABS(area_ha_roll5_mean)) * 100.0
                END AS area_ha_vs_roll5_pct_lag1,

                -- Supervised targets for horizons +1, +3, +5
                target_yield_h1,
                target_yield_h3,
                target_yield_h5,
                target_area_h1,
                target_area_h3,
                target_area_h5
            FROM rolling_stats
            ORDER BY
                country_or_area ASC,
                category ASC,
                year ASC;
            """
        )

        # 3. Write feature Parquet
        con.execute(
            f"""
            COPY engineered_features
            TO '{out_path_sql}'
            (FORMAT PARQUET, COMPRESSION ZSTD, ROW_GROUP_SIZE 100000);
            """
        )

        # 4. Print build diagnostics
        summary = con.execute(
            """
            SELECT
                COUNT(*) AS total_rows,
                COUNT(DISTINCT (country_or_area, category)) AS series_count,
                COUNT(*) FILTER (WHERE yield_lag_1 IS NOT NULL AND yield_roll5_mean IS NOT NULL) AS model_ready_rows,
                COUNT(*) FILTER (WHERE target_yield_h1 IS NOT NULL) AS h1_labeled_rows,
                COUNT(*) FILTER (WHERE target_yield_h3 IS NOT NULL) AS h3_labeled_rows,
                COUNT(*) FILTER (WHERE target_yield_h5 IS NOT NULL) AS h5_labeled_rows
            FROM engineered_features;
            """
        ).fetchone()

        elapsed = time.perf_counter() - start_time
        out_size_mb = output_parquet.stat().st_size / (1024 * 1024)

        print(f"Completed in {elapsed:.2f}s -> {output_parquet} ({out_size_mb:.2f} MB)")
        print(
            f"Rows: {summary[0]:,} | Series: {summary[1]:,} | "
            f"Lag1+Roll5 ready: {summary[2]:,}"
        )
        print(
            f"Labeled targets -> +1 yr: {summary[3]:,} | +3 yrs: {summary[4]:,} | +5 yrs: {summary[5]:,}"
        )

    finally:
        con.close()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Build leakage-free lag, rolling, growth, and horizon target features from crop_panel.parquet."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("backend/artifacts/crop_panel.parquet"),
        help="Input panel Parquet path (default: backend/artifacts/crop_panel.parquet)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("backend/artifacts/crop_features.parquet"),
        help="Output feature Parquet path (default: backend/artifacts/crop_features.parquet)",
    )
    parser.add_argument(
        "--threads",
        type=int,
        default=None,
        help="Optional DuckDB worker thread count",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    build_features_parquet(
        input_parquet=args.input,
        output_parquet=args.output,
        threads=args.threads,
    )