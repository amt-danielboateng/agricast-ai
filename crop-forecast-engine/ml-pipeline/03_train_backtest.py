from __future__ import annotations

import argparse
import json
from pathlib import Path
import time
import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
import pyarrow.parquet as pq

HG_PER_HA_TO_TONNES_PER_HA = 1e-4

FEATURE_COLS: list[str] = [
    "is_aggregate",
    "year",
    "yield_lag_1",
    "yield_lag_2",
    "yield_lag_3",
    "yield_lag_5",
    "area_ha_lag_1",
    "area_ha_lag_2",
    "area_ha_lag_3",
    "prod_tonnes_lag_1",
    "prod_tonnes_lag_2",
    "yield_roll3_mean",
    "yield_roll3_std",
    "yield_roll3_min",
    "yield_roll3_max",
    "yield_roll5_mean",
    "yield_roll5_std",
    "yield_roll5_min",
    "yield_roll5_max",
    "yield_roll10_mean",
    "yield_roll10_std",
    "area_ha_roll3_mean",
    "area_ha_roll5_mean",
    "yield_expanding_mean",
    "prior_yield_obs_count",
    "yield_diff_lag1_lag2",
    "yield_yoy_pct_lag1",
    "yield_vs_roll5_pct_lag1",
    "yield_cv_roll5",
    "area_ha_yoy_pct_lag1",
    "area_ha_vs_roll5_pct_lag1",
]

HORIZON_TARGET_MAP: dict[int, tuple[str, str]] = {
    1: ("target_yield_h1", "target_area_h1"),
    3: ("target_yield_h3", "target_area_h3"),
    5: ("target_yield_h5", "target_area_h5"),
}

TARGET_COLS = [target for target, _ in HORIZON_TARGET_MAP.values()]
MODEL_CATEGORICAL_INDICES = [0, 1]


def prepare_features_df(df: pd.DataFrame) -> pd.DataFrame:
    out = df
    out["country_or_area"] = out["country_or_area"].astype("category")
    out["category"] = out["category"].astype("category")
    out["is_aggregate"] = out["is_aggregate"].astype(bool)
    for column in set(FEATURE_COLS + ["area_ha", "area_ha_roll5_mean"]) - {
        "is_aggregate",
        "year",
    }:
        out[column] = pd.to_numeric(out[column], errors="coerce").astype(np.float32)
    return out


def get_model_feature_names() -> list[str]:
    return ["country_or_area", "category", *FEATURE_COLS]


def get_required_columns() -> list[str]:
    return list(
        dict.fromkeys(
            [
                "country_or_area",
                "category",
                *FEATURE_COLS,
                *TARGET_COLS,
                "area_ha",
                "area_ha_roll5_mean",
            ]
        )
    )


def build_feature_matrix(df: pd.DataFrame) -> np.ndarray:
    feature_names = get_model_feature_names()
    matrix = np.empty((len(df), len(feature_names)), dtype=np.float32)
    for index, column in enumerate(feature_names):
        if column in ("country_or_area", "category"):
            matrix[:, index] = df[column].cat.codes.to_numpy(dtype=np.float32)
        else:
            matrix[:, index] = df[column].to_numpy(
                dtype=np.float32, na_value=np.nan
            )
    return matrix


def make_quantile_model(
    alpha: float,
    random_state: int = 42,
    n_estimators: int = 250,
    n_jobs: int = 4,
) -> lgb.LGBMRegressor:
    return lgb.LGBMRegressor(
        objective="quantile",
        alpha=alpha,
        n_estimators=n_estimators,
        learning_rate=0.05,
        num_leaves=31,
        min_child_samples=30,
        subsample_for_bin=50000,
        colsample_bytree=0.8,
        subsample=0.8,
        subsample_freq=1,
        random_state=random_state,
        n_jobs=n_jobs,
        verbose=-1,
    )


def make_quantile_params(alpha: float, num_threads: int) -> dict:
    return {
        "objective": "quantile",
        "alpha": alpha,
        "metric": "quantile",
        "learning_rate": 0.05,
        "num_leaves": 31,
        "min_data_in_leaf": 30,
        "feature_fraction": 0.8,
        "bagging_fraction": 0.8,
        "bagging_freq": 1,
        "seed": 42,
        "num_threads": num_threads,
        "verbosity": -1,
    }


def enforce_non_crossing(
    p10: np.ndarray, p50: np.ndarray, p90: np.ndarray
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Ensure non-negative yields and monotonic quantile ordering P10 <= P50 <= P90."""
    q10 = np.maximum(0.0, np.asarray(p10, dtype=float))
    q50 = np.maximum(0.0, np.asarray(p50, dtype=float))
    q90 = np.maximum(0.0, np.asarray(p90, dtype=float))

    stacked = np.vstack([q10, q50, q90])
    sorted_q = np.sort(stacked, axis=0)
    return sorted_q[0], sorted_q[1], sorted_q[2]


def compute_smape(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    denom = np.abs(y_true) + np.abs(y_pred)
    mask = denom > 0
    if not np.any(mask):
        return 0.0
    return float(np.mean(200.0 * np.abs(y_true[mask] - y_pred[mask]) / denom[mask]))


def run_rolling_backtest(
    df: pd.DataFrame,
    feature_matrix: np.ndarray,
    horizons: list[int],
    min_train_rows: int = 500,
    max_cutoffs: int = 5,
    n_estimators: int = 100,
    num_threads: int = 4,
) -> pd.DataFrame:
    years = sorted(int(y) for y in df["year"].dropna().unique())
    if len(years) < 10:
        return pd.DataFrame()

    # Use rolling cutoff years starting after the first 60% of observed years
    start_idx = max(1, int(len(years) * 0.6))
    candidate_cutoffs = years[start_idx:-1]
    year_values = df["year"].to_numpy(dtype=np.int32)
    valid_lag = df["yield_lag_1"].notna().to_numpy()

    records: list[dict] = []
    for h in horizons:
        target_col, _ = HORIZON_TARGET_MAP[h]
        if target_col not in df.columns:
            continue

        target_values = df[target_col].to_numpy(dtype=np.float64)
        valid_rows = np.isfinite(target_values) & valid_lag
        eligible_cutoffs = [
            cutoff
            for cutoff in candidate_cutoffs
            if np.any((year_values == cutoff) & valid_rows)
            and np.count_nonzero((year_values <= cutoff - h) & valid_rows)
            >= min_train_rows
        ]
        if max_cutoffs > 0 and len(eligible_cutoffs) > max_cutoffs:
            if max_cutoffs == 1:
                eligible_cutoffs = [eligible_cutoffs[-1]]
            else:
                selected = np.linspace(
                    0, len(eligible_cutoffs) - 1, num=max_cutoffs, dtype=int
                )
                eligible_cutoffs = [eligible_cutoffs[index] for index in selected]

        for cutoff in eligible_cutoffs:
            fold_start = time.perf_counter()
            # Target observed at `year + h` must be strictly <= max(years)
            # Training rows only use rows where `year <= cutoff` and target is observed at `year + h <= cutoff`
            # to avoid any leakage past `cutoff`.
            train_mask = (year_values <= cutoff - h) & valid_rows
            test_mask = (year_values == cutoff) & valid_rows
            y_train = target_values[train_mask]
            y_test = target_values[test_mask]
            if len(y_train) < min_train_rows or len(y_test) == 0:
                continue

            print(
                f"Starting backtest h={h} cutoff={cutoff}: "
                f"train={len(y_train):,}, test={len(y_test):,}",
                flush=True,
            )
            train_set = lgb.Dataset(
                feature_matrix[train_mask],
                label=y_train,
                feature_name=get_model_feature_names(),
                categorical_feature=MODEL_CATEGORICAL_INDICES,
                free_raw_data=True,
                params={"num_threads": num_threads},
            )
            train_set.construct()
            test_matrix = feature_matrix[test_mask]
            predictions = []
            for alpha in (0.1, 0.5, 0.9):
                booster = lgb.train(
                    make_quantile_params(alpha, num_threads),
                    train_set,
                    num_boost_round=n_estimators,
                )
                predictions.append(booster.predict(test_matrix))

            p10, p50, p90 = enforce_non_crossing(
                predictions[0],
                predictions[1],
                predictions[2],
            )

            mae = float(np.mean(np.abs(y_test - p50)))
            smape = compute_smape(y_test, p50)
            coverage = float(np.mean((y_test >= p10) & (y_test <= p90)) * 100.0)

            records.append(
                {
                    "horizon": h,
                    "cutoff_year": cutoff,
                    "n_test": int(len(y_test)),
                    "mae_hg_ha": round(mae, 2),
                    "smape": round(smape, 2),
                    "coverage_p10_p90": round(coverage, 2),
                }
            )
            print(
                f"Backtest h={h} cutoff={cutoff}: train={len(y_train):,}, "
                f"test={len(y_test):,}, sMAPE={smape:.2f}, "
                f"elapsed={time.perf_counter() - fold_start:.1f}s",
                flush=True,
            )

    return pd.DataFrame(records)


def fit_full_horizon_models(
    df: pd.DataFrame,
    horizons: list[int],
    models_dir: Path,
    n_estimators: int = 250,
    num_threads: int = 4,
) -> dict[int, dict[str, lgb.LGBMRegressor]]:
    models_dir.mkdir(parents=True, exist_ok=True)
    feature_names = get_model_feature_names()
    trained: dict[int, dict[str, lgb.LGBMRegressor]] = {}

    for h in horizons:
        horizon_start = time.perf_counter()
        target_col, _ = HORIZON_TARGET_MAP[h]
        fit_df = df.loc[df[target_col].notna() & df["yield_lag_1"].notna()]
        if fit_df.empty:
            continue

        print(
            f"Training final models h={h}: {len(fit_df):,} rows, "
            f"{n_estimators} rounds, {num_threads} threads.",
            flush=True,
        )
        X_fit = fit_df[feature_names]
        y_fit = fit_df[target_col].to_numpy(dtype=float)

        m10 = make_quantile_model(0.1, n_estimators=n_estimators, n_jobs=num_threads).fit(
            X_fit, y_fit
        )
        m50 = make_quantile_model(0.5, n_estimators=n_estimators, n_jobs=num_threads).fit(
            X_fit, y_fit
        )
        m90 = make_quantile_model(0.9, n_estimators=n_estimators, n_jobs=num_threads).fit(
            X_fit, y_fit
        )

        joblib.dump(m10, models_dir / f"lgbm_h{h}_p10.joblib")
        joblib.dump(m50, models_dir / f"lgbm_h{h}_p50.joblib")
        joblib.dump(m90, models_dir / f"lgbm_h{h}_p90.joblib")

        trained[h] = {"p10": m10, "p50": m50, "p90": m90}
        print(
            f"Finished final models h={h} in {time.perf_counter() - horizon_start:.1f}s.",
            flush=True,
        )

    return trained


def generate_latest_forecasts(
    df: pd.DataFrame,
    trained_models: dict[int, dict[str, lgb.LGBMRegressor]],
    horizons: list[int],
) -> pd.DataFrame:
    feature_names = get_model_feature_names()

    # Latest row per (country_or_area, category) for inference
    latest_df = (
        df.sort_values("year")
        .groupby(["country_or_area", "category"], observed=True, as_index=False)
        .last()
    )
    if latest_df.empty:
        return pd.DataFrame()

    X_latest = latest_df[feature_names]
    forecast_rows: list[dict] = []

    for h in horizons:
        if h not in trained_models:
            continue
        models = trained_models[h]
        p10, p50, p90 = enforce_non_crossing(
            models["p10"].predict(X_latest),
            models["p50"].predict(X_latest),
            models["p90"].predict(X_latest),
        )

        for idx, row in latest_df.reset_index(drop=True).iterrows():
            base_year = int(row["year"])
            base_area = (
                float(row["area_ha"])
                if pd.notna(row["area_ha"]) and float(row["area_ha"]) > 0
                else (
                    float(row["area_ha_roll5_mean"])
                    if pd.notna(row["area_ha_roll5_mean"])
                    and float(row["area_ha_roll5_mean"]) > 0
                    else 1000.0
                )
            )
            y10 = float(p10[idx])
            y50 = float(p50[idx])
            y90 = float(p90[idx])

            forecast_rows.append(
                {
                    "country_or_area": str(row["country_or_area"]),
                    "is_aggregate": bool(row["is_aggregate"]),
                    "category": str(row["category"]),
                    "origin_year": base_year,
                    "horizon": h,
                    "year": base_year + h,
                    "yield_p10": round(y10, 2),
                    "yield_p50": round(y50, 2),
                    "yield_p90": round(y90, 2),
                    "area_ha_projected": round(base_area, 2),
                    "production_p10": round(y10 * HG_PER_HA_TO_TONNES_PER_HA * base_area, 2),
                    "production_p50": round(y50 * HG_PER_HA_TO_TONNES_PER_HA * base_area, 2),
                    "production_p90": round(y90 * HG_PER_HA_TO_TONNES_PER_HA * base_area, 2),
                }
            )

    return pd.DataFrame(forecast_rows)


def train_and_backtest(
    features_parquet: Path,
    forecasts_parquet: Path,
    backtest_parquet: Path,
    models_dir: Path,
    horizons: list[int],
    max_backtest_cutoffs: int = 5,
    backtest_estimators: int = 100,
    final_estimators: int = 250,
    num_threads: int = 4,
) -> None:
    if not features_parquet.exists():
        raise FileNotFoundError(f"Features Parquet not found: {features_parquet}")
    if max_backtest_cutoffs < 0:
        raise ValueError("max_backtest_cutoffs must be 0 (all cutoffs) or greater.")
    if backtest_estimators < 1 or final_estimators < 1:
        raise ValueError("Estimator counts must be greater than zero.")
    if num_threads < 1:
        raise ValueError("num_threads must be greater than zero.")

    forecasts_parquet.parent.mkdir(parents=True, exist_ok=True)
    backtest_parquet.parent.mkdir(parents=True, exist_ok=True)
    start_time = time.perf_counter()

    raw_df = pq.read_table(
        features_parquet,
        columns=get_required_columns(),
        memory_map=True,
    ).to_pandas()
    df = prepare_features_df(raw_df)
    feature_matrix = build_feature_matrix(df)
    print(
        f"Loaded {len(df):,} rows and {feature_matrix.shape[1]} float32 features; "
        f"using {num_threads} LightGBM threads.",
        flush=True,
    )

    # 1. Rolling expanding-window backtest
    backtest_df = run_rolling_backtest(
        df,
        feature_matrix,
        horizons=horizons,
        max_cutoffs=max_backtest_cutoffs,
        n_estimators=backtest_estimators,
        num_threads=num_threads,
    )
    if not backtest_df.empty:
        backtest_df.to_parquet(backtest_parquet, index=False, compression="zstd")
        summary = (
            backtest_df.groupby("horizon", as_index=False)[
                ["smape", "mae_hg_ha", "coverage_p10_p90"]
            ]
            .mean()
            .round(2)
        )
        print("Rolling Backtest Summary (mean across cutoff years):")
        print(summary.to_string(index=False))

    # 2. Fit full-history quantile models per horizon & save artifacts
    trained_models = fit_full_horizon_models(
        df,
        horizons=horizons,
        models_dir=models_dir,
        n_estimators=final_estimators,
        num_threads=num_threads,
    )

    # 3. Generate forecast rows for FastAPI/frontend consumption
    forecasts_df = generate_latest_forecasts(df, trained_models=trained_models, horizons=horizons)
    if not forecasts_df.empty:
        forecasts_df.to_parquet(forecasts_parquet, index=False, compression="zstd")

    # 4. Write lightweight model metadata manifest
    manifest = {
        "model_family": "LightGBMRegressor(objective='quantile')",
        "quantiles": [0.1, 0.5, 0.9],
        "horizons": horizons,
        "feature_count": len(get_model_feature_names()),
        "forecast_rows": int(len(forecasts_df)),
        "backtest_rows": int(len(backtest_df)),
        "max_backtest_cutoffs": max_backtest_cutoffs,
        "backtest_estimators": backtest_estimators,
        "final_estimators": final_estimators,
        "num_threads": num_threads,
        "backtest_is_full": max_backtest_cutoffs == 0,
        "backtest_cutoffs_by_horizon": {
            str(h): int(count)
            for h, count in backtest_df.groupby("horizon").size().items()
        }
        if not backtest_df.empty
        else {},
    }
    (models_dir / "training_manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8"
    )

    elapsed = time.perf_counter() - start_time
    print(f"Completed training & backtesting in {elapsed:.2f}s -> {forecasts_parquet}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train LightGBM P10/P50/P90 quantile models with rolling backtesting."
    )
    parser.add_argument(
        "--features",
        type=Path,
        default=Path("backend/artifacts/crop_features.parquet"),
        help="Input feature Parquet path",
    )
    parser.add_argument(
        "--forecasts-out",
        type=Path,
        default=Path("backend/artifacts/forecasts.parquet"),
        help="Output forecasts Parquet path",
    )
    parser.add_argument(
        "--backtest-out",
        type=Path,
        default=Path("backend/artifacts/backtest_metrics.parquet"),
        help="Output rolling backtest metrics Parquet path",
    )
    parser.add_argument(
        "--models-dir",
        type=Path,
        default=Path("backend/artifacts/models"),
        help="Directory to store trained quantile models",
    )
    parser.add_argument(
        "--horizons",
        type=int,
        nargs="+",
        default=[1, 3, 5],
        choices=[1, 3, 5],
        help="Forecast horizons in years (default: 1 3 5)",
    )
    parser.add_argument(
        "--max-backtest-cutoffs",
        type=int,
        default=5,
        help="Evenly spaced cutoffs per horizon; use 0 to evaluate all cutoffs (default: 5)",
    )
    parser.add_argument(
        "--backtest-estimators",
        type=int,
        default=100,
        help="Boosting rounds per quantile model during backtesting (default: 100)",
    )
    parser.add_argument(
        "--final-estimators",
        type=int,
        default=250,
        help="Boosting rounds per final model (default: 250)",
    )
    parser.add_argument(
        "--num-threads",
        type=int,
        default=4,
        help="LightGBM threads per model (default: 4)",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    train_and_backtest(
        features_parquet=args.features,
        forecasts_parquet=args.forecasts_out,
        backtest_parquet=args.backtest_out,
        models_dir=args.models_dir,
        horizons=sorted(set(args.horizons)),
        max_backtest_cutoffs=args.max_backtest_cutoffs,
        backtest_estimators=args.backtest_estimators,
        final_estimators=args.final_estimators,
        num_threads=args.num_threads,
    )