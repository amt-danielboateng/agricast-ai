"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { simulateForecast, type SimulateResponsePayload } from "@/lib/api";
import type { ForecastPoint } from "@/types/forecast";

interface ScenarioPanelProps {
  countryOrArea: string;
  category: string;
  horizon: number;
  baselineForecast: ForecastPoint[];
  onSimulationChange?: (result: SimulateResponsePayload | null) => void;
}

interface ScenarioPanelContentProps extends ScenarioPanelProps {
  useLiveModel: boolean;
  setUseLiveModel: React.Dispatch<React.SetStateAction<boolean>>;
}

const PRESETS = [-15, 0, 10, 25];

export default function ScenarioPanel({
  countryOrArea,
  category,
  horizon,
  ...props
}: ScenarioPanelProps) {
  const [useLiveModel, setUseLiveModel] = useState<boolean>(true);

  return (
    <ScenarioPanelContent
      key={JSON.stringify([countryOrArea, category, horizon])}
      countryOrArea={countryOrArea}
      category={category}
      horizon={horizon}
      {...props}
      useLiveModel={useLiveModel}
      setUseLiveModel={setUseLiveModel}
    />
  );
}

function ScenarioPanelContent({
  countryOrArea,
  category,
  horizon,
  baselineForecast,
  onSimulationChange,
  useLiveModel,
  setUseLiveModel,
}: ScenarioPanelContentProps) {
  const [areaAdjustmentPct, setAreaAdjustmentPct] = useState<number>(0);
  const [simResult, setSimResult] = useState<SimulateResponsePayload | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleAreaAdjustmentChange = (nextAdjustmentPct: number) => {
    setAreaAdjustmentPct(nextAdjustmentPct);
    if (nextAdjustmentPct === 0) {
      setSimResult(null);
      setError(null);
      onSimulationChange?.(null);
    }
  };

  useEffect(() => {
    if (!countryOrArea || !category || baselineForecast.length === 0 || areaAdjustmentPct === 0) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await simulateForecast({
          country_or_area: countryOrArea,
          category,
          horizon,
          area_adjustment_pct: areaAdjustmentPct,
          use_live_model: useLiveModel,
        });
        if (!cancelled) {
          setSimResult(res);
          onSimulationChange?.(res);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Simulation failed");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    countryOrArea,
    category,
    horizon,
    areaAdjustmentPct,
    useLiveModel,
    baselineForecast.length,
    onSimulationChange,
  ]);

  const totals = useMemo(() => {
    const baseProd = baselineForecast.reduce((acc, p) => acc + p.production_p50, 0);
    const baseArea = baselineForecast.reduce((acc, p) => acc + p.area_ha_projected, 0);

    const simList = simResult?.simulated_forecast ?? baselineForecast;
    const simProd = simList.reduce((acc, p) => acc + p.production_p50, 0);
    const simArea = simList.reduce((acc, p) => acc + p.area_ha_projected, 0);
    const deltaProdPct = baseProd > 0 ? ((simProd - baseProd) / baseProd) * 100 : 0;

    return { baseProd, baseArea, simProd, simArea, deltaProdPct };
  }, [baselineForecast, simResult]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
          <h3 className="text-sm font-semibold text-slate-900">
            Area Harvested What-If Simulation
          </h3>
        </div>

        <button
          type="button"
          onClick={() => handleAreaAdjustmentChange(0)}
          disabled={areaAdjustmentPct === 0}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      {/* Slider Control */}
      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between text-xs">
          <span className="text-slate-600">Area Harvested Adjustment (`Ha`)</span>
          <span
            className={`font-mono font-semibold ${
              areaAdjustmentPct > 0
                ? "text-emerald-700"
                : areaAdjustmentPct < 0
                ? "text-amber-700"
                : "text-slate-800"
            }`}
          >
            {areaAdjustmentPct > 0 ? `+${areaAdjustmentPct}%` : `${areaAdjustmentPct}%`}
          </span>
        </div>

        <input
          type="range"
          min={-50}
          max={100}
          step={5}
          value={areaAdjustmentPct}
          onChange={(e) => handleAreaAdjustmentChange(Number(e.target.value))}
          aria-label="Area Harvested adjustment percentage"
          className="h-2 w-full cursor-pointer accent-emerald-600"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handleAreaAdjustmentChange(p)}
                className={`rounded-md px-2 py-1 font-mono text-xs transition ${
                  areaAdjustmentPct === p
                    ? "bg-emerald-600 font-semibold text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {p > 0 ? `+${p}%` : `${p}%`}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={useLiveModel}
              onChange={(e) => setUseLiveModel(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            Re-score LightGBM quantiles
          </label>
        </div>
      </div>

      {/* Summary Readout */}
      <div className="grid grid-cols-2 gap-2.5 rounded-lg bg-slate-50 p-3 text-xs">
        <div>
          <div className="text-slate-500">Cumulative P50 Production ({horizon}y)</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
            {totals.simProd.toLocaleString(undefined, { maximumFractionDigits: 0 })} t
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-slate-500">
            Base: {totals.baseProd.toLocaleString(undefined, { maximumFractionDigits: 0 })} t
          </div>
        </div>

        <div>
          <div className="text-slate-500">Net Production Impact</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold ${
              totals.deltaProdPct > 0
                ? "text-emerald-700"
                : totals.deltaProdPct < 0
                ? "text-amber-700"
                : "text-slate-700"
            }`}
          >
            {totals.deltaProdPct > 0
              ? `+${totals.deltaProdPct.toFixed(1)}%`
              : `${totals.deltaProdPct.toFixed(1)}%`}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-slate-500">
            Area: {totals.simArea.toLocaleString(undefined, { maximumFractionDigits: 0 })} Ha
          </div>
        </div>
      </div>

      {/* Status Footer */}
      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          {loading
            ? "Running scenario simulation..."
            : simResult
            ? `Engine: ${simResult.simulation_engine}`
            : "Baseline forecast active (0% adjustment)"}
        </span>
        {error && <span className="font-medium text-red-600">{error}</span>}
      </div>
    </div>
  );
}