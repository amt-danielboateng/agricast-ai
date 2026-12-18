from __future__ import annotations

import argparse
from pathlib import Path
import time
import duckdb


def build_panel_parquet(
    input_csv: Path,
    output_parquet: Path,
    threads: int | None = None,
) -> None:
    if not input_csv.exists():
        raise FileNotFoundError(f"Input CSV not found: {input_csv}")

    output_parquet.parent.mkdir(parents=True, exist_ok=True)
    start_time = time.perf_counter()

    con = duckdb.connect(database=":memory:")
    try:
        if threads is not None and threads > 0:
            con.execute(f"PRAGMA threads={threads};")

        # Escape single quotes in paths for safe SQL literal embedding
        csv_path_sql = str(input_csv.resolve()).replace("'", "''")
        out_path_sql = str(output_parquet.resolve()).replace("'", "''")

        # 1. Stage raw CSV with explicit string typing for noisy columns before casting
        con.execute(
            f"""
            CREATE OR REPLACE TEMP TABLE staged_raw AS
            SELECT
                TRIM(CAST(country_or_area AS VARCHAR)) AS country_or_area,
                TRY_CAST(TRIM(CAST(element_code AS VARCHAR)) AS INTEGER) AS element_code,
                TRIM(CAST(element AS VARCHAR)) AS element,
                TRY_CAST(TRIM(CAST(year AS VARCHAR)) AS INTEGER) AS year,
                TRIM(CAST(unit AS VARCHAR)) AS unit,
                TRY_CAST(TRIM(CAST(value AS VARCHAR)) AS DOUBLE) AS value,
                NULLIF(TRIM(CAST(value_footnotes AS VARCHAR)), '') AS footnote,
                TRIM(CAST(category AS VARCHAR)) AS category
            FROM read_csv_auto(
                '{csv_path_sql}',
                header = TRUE,
                all_varchar = TRUE,
                ignore_errors = FALSE
            );
            """
        )

        # 2. Filter valid panel rows and tag FAO macro aggregates (' +')
        con.execute(
            """
            CREATE OR REPLACE TEMP TABLE cleaned_panel AS
            SELECT
                country_or_area,
                ENDS_WITH(country_or_area, ' +') AS is_aggregate,
                category,
                year,
                element_code,
                element,
                unit,
                value,
                footnote
            FROM staged_raw
            WHERE country_or_area IS NOT NULL
              AND country_or_area <> ''
              AND category IS NOT NULL
              AND category <> ''
              AND year BETWEEN 1900 AND 2100
              AND value IS NOT NULL
              AND NOT isnan(value)
              AND NOT isinf(value);
            """
        )

        # 3. Pivot key FAO crop elements into wide columns per (country_or_area, category, year)
        con.execute(
            """
            CREATE OR REPLACE TEMP TABLE wide_panel AS
            SELECT
                country_or_area,
                BOOL_OR(is_aggregate) AS is_aggregate,
                category,
                year,
                MAX(CASE WHEN element = 'Area Harvested' THEN value END) AS area_ha,
                MAX(CASE WHEN element = 'Yield' THEN value END) AS yield_hg_ha,
                MAX(CASE WHEN element = 'Production Quantity' THEN value END) AS production_tonnes,
                -- Derived convenience metric: 1 Hg/Ha = 1e-4 tonnes/Ha
                MAX(CASE WHEN element = 'Yield' THEN value * 0.0001 END) AS yield_tonnes_ha,
                COUNT(DISTINCT element) AS elements_present,
                STRING_AGG(
                    DISTINCT element || ':' || footnote,
                    '; '
                    ORDER BY element || ':' || footnote
                ) FILTER (WHERE footnote IS NOT NULL) AS footnotes
            FROM cleaned_panel
            GROUP BY
                country_or_area,
                category,
                year
            ORDER BY
                country_or_area ASC,
                category ASC,
                year ASC;
            """
        )

        # 4. Write compressed Parquet artifact
        con.execute(
            f"""
            COPY wide_panel
            TO '{out_path_sql}'
            (FORMAT PARQUET, COMPRESSION ZSTD, ROW_GROUP_SIZE 100000);
            """
        )

        # 5. Print diagnostic summary
        raw_count = con.execute("SELECT COUNT(*) FROM staged_raw;").fetchone()[0]
        clean_count = con.execute("SELECT COUNT(*) FROM cleaned_panel;").fetchone()[0]
        wide_count = con.execute("SELECT COUNT(*) FROM wide_panel;").fetchone()[0]
        stats = con.execute(
            """
            SELECT
                COUNT(DISTINCT country_or_area) FILTER (WHERE NOT is_aggregate) AS num_countries,
                COUNT(DISTINCT country_or_area) FILTER (WHERE is_aggregate) AS num_aggregates,
                COUNT(DISTINCT category) AS num_crops,
                MIN(year) AS min_year,
                MAX(year) AS max_year,
                COUNT(*) FILTER (WHERE yield_hg_ha IS NOT NULL) AS non_null_yield_rows,
                COUNT(*) FILTER (WHERE production_tonnes IS NOT NULL) AS non_null_prod_rows,
                COUNT(*) FILTER (WHERE area_ha IS NOT NULL) AS non_null_area_rows
            FROM wide_panel;
            """
        ).fetchone()

        elapsed = time.perf_counter() - start_time
        out_size_mb = output_parquet.stat().st_size / (1024 * 1024)

        print(f"Completed in {elapsed:.2f}s -> {output_parquet} ({out_size_mb:.2f} MB)")
        print(f"Staged rows: {raw_count:,} | Valid long rows: {clean_count:,} | Pivoted panel rows: {wide_count:,}")
        print(
            f"Countries: {stats[0]} | Aggregates ('+'): {stats[1]} | Crops: {stats[2]} | "
            f"Years: {stats[3]}–{stats[4]}"
        )
        print(
            f"Non-null counts -> Yield: {stats[5]:,} | Production: {stats[6]:,} | Area: {stats[7]:,}"
        )

    finally:
        con.close()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Ingest FAO crop CSV with DuckDB and pivot into a wide Parquet panel."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("fao_data_crops_data.csv"),
        help="Path to raw fao_data_crops_data.csv (default: ./fao_data_crops_data.csv)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("backend/artifacts/crop_panel.parquet"),
        help="Output Parquet path (default: ./backend/artifacts/crop_panel.parquet)",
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
    build_panel_parquet(
        input_csv=args.input,
        output_parquet=args.output,
        threads=args.threads,
    )