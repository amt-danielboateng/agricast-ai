import type {
  ForecastPoint,
  ForecastResponse,
  YieldUnit,
} from "@/types/forecast";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export type { YieldUnit };

export interface EntityOption {
  country_or_area: string;
  is_aggregate: boolean;
  crop_count?: number;
  min_year?: number;
  max_year?: number;
}

export interface CropOption {
  category: string;
  min_year: number;
  max_year: number;
  record_count: number;
}

export interface SimulateRequestPayload {
  country_or_area: string;
  category: string;
  horizon: number;
  area_adjustment_pct: number;
  use_live_model?: boolean;
}

export interface SimulateResponsePayload {
  country_or_area: string;
  category: string;
  horizon: number;
  area_adjustment_pct: number;
  simulation_engine: string;
  simulated_forecast: ForecastPoint[];
}

export async function fetchEntities(
  includeAggregates = false
): Promise<EntityOption[]> {
  const params = new URLSearchParams({
    include_aggregates: String(includeAggregates),
  });
  const res = await fetch(`${API_BASE}/metadata/entities?${params.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Failed to load entities (${res.status})`);
  }
  return res.json();
}

export async function fetchCrops(countryOrArea: string): Promise<CropOption[]> {
  const params = new URLSearchParams({ country_or_area: countryOrArea });
  const res = await fetch(`${API_BASE}/metadata/crops?${params.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Failed to load crops (${res.status})`);
  }
  return res.json();
}

export async function fetchForecast(
  country: string,
  category: string,
  horizon = 3
): Promise<ForecastResponse> {
  const params = new URLSearchParams({
    country_or_area: country,
    category,
    horizon: String(horizon),
  });
  const res = await fetch(`${API_BASE}/forecast?${params.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Forecast request failed (${res.status})`);
  }
  return res.json();
}

export async function simulateForecast(
  payload: SimulateRequestPayload
): Promise<SimulateResponsePayload> {
  const res = await fetch(`${API_BASE}/forecast/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      use_live_model: true,
      ...payload,
    }),
  });
  if (!res.ok) {
    throw new Error(`Simulation request failed (${res.status})`);
  }
  return res.json();
}