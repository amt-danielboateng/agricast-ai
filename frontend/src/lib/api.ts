import type { ForecastResponse } from "@/types/forecast";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export async function fetchEntities(includeAggregates = false) {
  const res = await fetch(
    `${API_BASE}/metadata/entities?include_aggregates=${includeAggregates}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error("Failed to load entities");
  return res.json() as Promise<{ country_or_area: string; is_aggregate: boolean }[]>;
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
  if (!res.ok) throw new Error(`Forecast request failed (${res.status})`);
  return res.json();
}