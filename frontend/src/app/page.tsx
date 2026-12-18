"use client";

import React, { useCallback, useEffect, useState } from "react";
import ForecastChart from "@/components/dashboard/ForecastChart";
import ScenarioPanel from "@/components/dashboard/ScenarioPanel";
import {
  fetchCrops,
  fetchEntities,
  fetchForecast,
  type CropOption,
  type EntityOption,
  type SimulateResponsePayload,
} from "@/lib/api";
import type { ForecastResponse, YieldUnit } from "@/types/forecast";

const HORIZONS = [1, 3, 5] as const;

export default function ForecastingStudioPage() {
  const [includeAggregates, setIncludeAggregates] = useState<boolean>(false);
  const [entities, setEntities] = useState<EntityOption[]>([]);
  const [selectedCountry, setSelectedCountry] = useState<string>("");

  const [crops, setCrops] = useState<CropOption[]>([]);
  const [selectedCrop, setSelectedCrop] = useState<string>("");

  const [horizon, setHorizon] = useState<number>(3);
  const [unit, setUnit] = useState<YieldUnit>("Hg/Ha");

  const [forecastData, setForecastData] = useState<ForecastResponse | null>(null);
  const [simResult, setSimResult] = useState<SimulateResponsePayload | null>(null);

  const [loadingMeta, setLoadingMeta] = useState<boolean>(true);
  const [loadingForecast, setLoadingForecast] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Load countries/areas (and optional '+' regional aggregates)
  useEffect(() => {
    let cancelled = false;
    async function loadEntities() {
      setLoadingMeta(true);
      setError(null);
      try {
        const list = await fetchEntities(includeAggregates);
        if (cancelled) return;
        setEntities(list);

        if (list.length === 0) {
          setSelectedCountry("");
          setCrops([]);
          setSelectedCrop("");
          setForecastData(null);
          return;
        }

        const hasCurrent = list.some((e) => e.country_or_area === selectedCountry);
        if (!hasCurrent) {
          const preferred =
            list.find((e) => e.country_or_area === "Ghana")?.country_or_area ??
            list[0].country_or_area;
          setSelectedCountry(preferred);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load entities");
        }
      } finally {
        if (!cancelled) {
          setLoadingMeta(false);
        }
      }
    }

    loadEntities();
    return () => {
      cancelled = true;
    };
  }, [includeAggregates, selectedCountry]);

  // 2. Load available crops whenever country/area changes
  useEffect(() => {
    if (!selectedCountry) return;

    let cancelled = false;
    async function loadCrops() {
      setError(null);
      try {
        const cropList = await fetchCrops(selectedCountry);
        if (cancelled) return;
        setCrops(cropList);

        if (cropList.length === 0) {
          setSelectedCrop("");
          setForecastData(null);
          return;
        }

        const stillAvailable = cropList.some((c) => c.category === selectedCrop);
        if (!stillAvailable) {
          const preferredCrop =
            cropList.find((c) => /maize|rice|cassava|cocoa/i.test(c.category))
              ?.category ?? cropList[0].category;
          setSelectedCrop(preferredCrop);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load crops");
        }
      }
    }

    loadCrops();
    return () => {
      cancelled = true;
    };
  }, [selectedCountry, selectedCrop]);

  // 3. Fetch baseline forecast when country, crop, or horizon changes
  useEffect(() => {
    if (!selectedCountry || !selectedCrop) return;

    let cancelled = false;
    async function loadBaseline() {
      setLoadingForecast(true);
      setError(null);
      setSimResult(null);
      try {
        const data = await fetchForecast(selectedCountry, selectedCrop, horizon);
        if (!cancelled) {
          setForecastData(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load forecast");
        }
      } finally {
        if (!cancelled) {
          setLoadingForecast(false);
        }
      }
    }

    loadBaseline();
    return () => {
      cancelled = true;
    };
  }, [selectedCountry, selectedCrop, horizon]);

  const handleSimulationChange = useCallback(
    (nextSim: SimulateResponsePayload | null) => {
      setSimResult(nextSim);
    },
    []
  );

  const latestHistory =
    forecastData?.history && forecastData.history.length > 0
      ? forecastData.history[forecastData.history.length - 1]
      : null;
  const horizonP50Forecast =
    forecastData?.forecast && forecastData.forecast.length > 0
      ? forecastData.forecast[forecastData.forecast.length - 1]
      : null;

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Query Bar */}
      <header className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-emerald-700">
            Forecasting Studio
          </p>
          <h1 className="text-xl font-semibold text-slate-900">
            Crop Yield &amp; Production Forecasting Engine
          </h1>
          <p className="text-xs text-slate-500">
            Probabilistic P10–P90 yield intervals with Area Harvested (Ha) scenario simulation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Country / Area Selector */}
          <label className="flex flex-col text-xs text-slate-600">
            <span className="mb-1 font-medium">Country / Area</span>
            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              disabled={loadingMeta || entities.length === 0}
              className="min-w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              {entities.map((ent) => (
                <option key={ent.country_or_area} value={ent.country_or_area}>
                  {ent.country_or_area}
                </option>
              ))}
            </select>
          </label>

          {/* Crop Category Selector */}
          <label className="flex flex-col text-xs text-slate-600">
            <span className="mb-1 font-medium">Crop Category</span>
            <select
              value={selectedCrop}
              onChange={(e) => setSelectedCrop(e.target.value)}
              disabled={crops.length === 0}
              className="min-w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              {crops.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.category}
                </option>
              ))}
            </select>
          </label>

          {/* Horizon Selector */}
          <div className="flex flex-col text-xs text-slate-600">
            <span className="mb-1 font-medium">Horizon</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 font-mono">
              {HORIZONS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizon(h)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    horizon === h
                      ? "bg-white font-semibold text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  +{h}y
                </button>
              ))}
            </div>
          </div>

          {/* Yield Unit Switcher */}
          <div className="flex flex-col text-xs text-slate-600">
            <span className="mb-1 font-medium">Yield Unit</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 font-mono">
              {(["Hg/Ha", "tonnes/Ha"] as YieldUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    unit === u
                      ? "bg-white font-semibold text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Include '+' Aggregates Toggle */}
          <label className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={includeAggregates}
              onChange={(e) => setIncludeAggregates(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Include `+` aggregates
          </label>
        </div>
      </header>

      {/* Error Banner */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Compact Summary Strip */}
      {forecastData && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-xs text-slate-500">
              Latest Observed ({latestHistory?.year ?? "—"})
            </div>
            <div className="mt-1 font-mono text-base font-semibold text-slate-900">
              {latestHistory?.yield_hg_ha != null
                ? unit === "tonnes/Ha"
                  ? `${(latestHistory.yield_hg_ha * 1e-4).toFixed(3)} tonnes/Ha`
                  : `${latestHistory.yield_hg_ha.toLocaleString()} Hg/Ha`
                : "—"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-xs text-slate-500">
              P50 Yield ({horizonP50Forecast?.year ?? `+${horizon}y`})
            </div>
            <div className="mt-1 font-mono text-base font-semibold text-emerald-700">
              {horizonP50Forecast
                ? unit === "tonnes/Ha"
                  ? `${(horizonP50Forecast.yield_p50 * 1e-4).toFixed(3)} tonnes/Ha`
                  : `${horizonP50Forecast.yield_p50.toLocaleString()} Hg/Ha`
                : "—"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-xs text-slate-500">
              Horizon P50 Production ({horizonP50Forecast?.year ?? `+${horizon}y`})
            </div>
            <div className="mt-1 font-mono text-base font-semibold text-slate-900">
              {horizonP50Forecast
                ? `${horizonP50Forecast.production_p50.toLocaleString()} t`
                : "—"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-xs text-slate-500">Backtest sMAPE / P10–P90 Cov.</div>
            <div className="mt-1 font-mono text-base font-semibold text-slate-900">
              {forecastData.metrics.smape}% · {forecastData.metrics.coverage_p10_p90}%
            </div>
          </div>
        </section>
      )}

      {/* Primary Workspace: ForecastChart + ScenarioPanel */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {loadingForecast && !forecastData ? (
            <div className="flex h-96 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-500">
              Loading forecast series...
            </div>
          ) : forecastData ? (
            <ForecastChart
              history={forecastData.history}
              forecast={forecastData.forecast}
              simulatedForecast={simResult?.simulated_forecast ?? null}
              unit={unit}
              title={`${forecastData.category} — ${forecastData.country_or_area}`}
            />
          ) : (
            <div className="flex h-96 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-500">
              Select a country/area and crop category to view forecasts.
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          {forecastData && selectedCountry && selectedCrop ? (
            <ScenarioPanel
              countryOrArea={selectedCountry}
              category={selectedCrop}
              horizon={horizon}
              baselineForecast={forecastData.forecast}
              onSimulationChange={handleSimulationChange}
            />
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-500">
              Scenario simulation ready once baseline loads.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}