export type YieldUnit = "Hg/Ha" | "tonnes/Ha";

export interface HistoricalPoint {
  year: number;
  area_ha: number | null;
  yield_hg_ha: number | null;
  production_tonnes: number | null;
  footnotes: string | null;
}

export interface ForecastPoint {
  year: number;
  yield_p10: number;
  yield_p50: number;
  yield_p90: number;
  area_ha_projected: number;
  production_p10: number;
  production_p50: number;
  production_p90: number;
}

export interface FeatureDriver {
  feature: string;
  label: string;
  shap_value: number;
}

export interface ForecastResponse {
  country_or_area: string;
  is_aggregate: boolean;
  category: string;
  horizon: number;
  history: HistoricalPoint[];
  forecast: ForecastPoint[];
  metrics: {
    smape: number;
    mae_hg_ha: number;
    coverage_p10_p90: number;
    official_record_pct: number;
  };
  drivers: FeatureDriver[];
}