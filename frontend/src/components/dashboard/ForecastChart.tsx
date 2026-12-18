"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ForecastPoint, HistoricalPoint, YieldUnit } from "@/types/forecast";

interface ForecastChartProps {
  history: HistoricalPoint[];
  forecast: ForecastPoint[];
  simulatedForecast?: ForecastPoint[] | null;
  unit?: YieldUnit;
  title?: string;
}

interface ChartDatum {
  year: number;
  isForecast: boolean;
  historicalYield: number | null;
  footnotes: string | null;
  yieldP50: number | null;
  yieldBand: [number, number] | null;
  yieldP10: number | null;
  yieldP90: number | null;
  simYieldP50: number | null;
  simProductionP50: number | null;
  baseProductionP50: number | null;
}

const HG_TO_TONNES_PER_HA = 1e-4;

function convertYield(val: number | null | undefined, unit: YieldUnit): number | null {
  if (val === null || val === undefined || Number.isNaN(val)) return null;
  return unit === "tonnes/Ha" ? Number((val * HG_TO_TONNES_PER_HA).toFixed(4)) : Number(val.toFixed(1));
}

function formatNumber(val: number | null | undefined, unit: YieldUnit): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return unit === "tonnes/Ha"
    ? val.toLocaleString(undefined, { maximumFractionDigits: 3 })
    : val.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
  unit: YieldUnit;
}

function ForecastTooltip({ active, payload, unit }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-md">
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-slate-100 pb-1">
        <span className="font-mono text-sm font-semibold text-slate-900">{d.year}</span>
        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
          {d.isForecast ? "Forecast" : "Observed"}
        </span>
      </div>

      {d.historicalYield !== null && (
        <div className="flex justify-between gap-4 py-0.5">
          <span className="text-slate-600">Observed Yield:</span>
          <span className="font-mono font-semibold text-slate-900">
            {formatNumber(d.historicalYield, unit)} {unit}
          </span>
        </div>
      )}

      {d.yieldP50 !== null && (
        <>
          <div className="flex justify-between gap-4 py-0.5">
            <span className="text-emerald-700">Baseline P50:</span>
            <span className="font-mono font-semibold text-emerald-800">
              {formatNumber(d.yieldP50, unit)} {unit}
            </span>
          </div>
          <div className="flex justify-between gap-4 py-0.5">
            <span className="text-slate-500">P10–P90 Band:</span>
            <span className="font-mono text-slate-700">
              {formatNumber(d.yieldP10, unit)} – {formatNumber(d.yieldP90, unit)} {unit}
            </span>
          </div>
        </>
      )}

      {d.simYieldP50 !== null && (
        <div className="mt-1 border-t border-slate-100 pt-1">
          <div className="flex justify-between gap-4 py-0.5">
            <span className="text-amber-700">Scenario P50 Yield:</span>
            <span className="font-mono font-semibold text-amber-800">
              {formatNumber(d.simYieldP50, unit)} {unit}
            </span>
          </div>
          {d.simProductionP50 !== null && (
            <div className="flex justify-between gap-4 py-0.5">
              <span className="text-slate-500">Scenario Prod. (P50):</span>
              <span className="font-mono text-slate-800">
                {d.simProductionP50.toLocaleString(undefined, { maximumFractionDigits: 0 })} t
              </span>
            </div>
          )}
        </div>
      )}

      {d.footnotes && (
        <div className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
          Footnote: <span className="font-mono">{d.footnotes}</span>
        </div>
      )}
    </div>
  );
}

export default function ForecastChart({
  history,
  forecast,
  simulatedForecast = null,
  unit: externalUnit,
  title = "Crop Yield Trajectory & Uncertainty Band",
}: ForecastChartProps) {
  const [internalUnit, setInternalUnit] = useState<YieldUnit>("Hg/Ha");
  const activeUnit = externalUnit ?? internalUnit;

  const simByYear = useMemo(() => {
    const map = new Map<number, ForecastPoint>();
    if (simulatedForecast) {
      for (const pt of simulatedForecast) {
        map.set(pt.year, pt);
      }
    }
    return map;
  }, [simulatedForecast]);

  const chartData = useMemo<ChartDatum[]>(() => {
    const sortedHist = [...history].sort((a, b) => a.year - b.year);
    const sortedFcst = [...forecast].sort((a, b) => a.year - b.year);
    const lastHist = sortedHist[sortedHist.length - 1];

    const histRows: ChartDatum[] = sortedHist.map((pt, idx) => {
      const isLastHist = idx === sortedHist.length - 1 && sortedFcst.length > 0;
      const firstFcst = sortedFcst[0];
      const hYield = convertYield(pt.yield_hg_ha, activeUnit);

      // Bridge the last observed point into the forecast fan so lines connect seamlessly
      const bridgeP50 = isLastHist ? hYield : null;
      const bridgeP10 = isLastHist && hYield !== null ? hYield : null;
      const bridgeP90 = isLastHist && hYield !== null ? hYield : null;
      const bridgeBand: [number, number] | null =
        bridgeP10 !== null && bridgeP90 !== null ? [bridgeP10, bridgeP90] : null;
      const bridgeSim = isLastHist && firstFcst ? hYield : null;

      return {
        year: pt.year,
        isForecast: false,
        historicalYield: hYield,
        footnotes: pt.footnotes,
        yieldP50: bridgeP50,
        yieldBand: bridgeBand,
        yieldP10: bridgeP10,
        yieldP90: bridgeP90,
        simYieldP50: bridgeSim,
        simProductionP50: null,
        baseProductionP50: pt.production_tonnes ?? null,
      };
    });

    const fcstRows: ChartDatum[] = sortedFcst.map((pt) => {
      const p10 = convertYield(pt.yield_p10, activeUnit);
      const p50 = convertYield(pt.yield_p50, activeUnit);
      const p90 = convertYield(pt.yield_p90, activeUnit);
      const simPt = simByYear.get(pt.year);
      const simP50 = simPt ? convertYield(simPt.yield_p50, activeUnit) : null;

      return {
        year: pt.year,
        isForecast: true,
        historicalYield: null,
        footnotes: null,
        yieldP50: p50,
        yieldBand: p10 !== null && p90 !== null ? [p10, p90] : null,
        yieldP10: p10,
        yieldP90: p90,
        simYieldP50: simP50,
        simProductionP50: simPt ? simPt.production_p50 : null,
        baseProductionP50: pt.production_p50,
      };
    });

    return [...histRows, ...fcstRows];
  }, [history, forecast, simByYear, activeUnit]);

  const footnotePoints = useMemo(
    () => chartData.filter((d) => !d.isForecast && d.footnotes && d.historicalYield !== null),
    [chartData]
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">
            Historical yield with FAO footnote markers, baseline P50, and shaded P10–P90 interval
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-3 text-[11px] text-slate-600 sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-800" />
              Observed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              P50 (P10–P90)
            </span>
            {simulatedForecast && simulatedForecast.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 border-t-2 border-dashed border-amber-600" />
                Scenario P50
              </span>
            )}
          </div>

          {!externalUnit && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-mono">
              {(["Hg/Ha", "tonnes/Ha"] as YieldUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setInternalUnit(u)}
                  className={`rounded-md px-2 py-1 transition ${
                    activeUnit === u
                      ? "bg-white font-semibold text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 12, right: 16, left: 8, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis
              dataKey="year"
              tick={{ fontSize: 11, fill: "#475569" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#475569" }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => formatNumber(v, activeUnit)}
              label={{
                value: activeUnit,
                angle: -90,
                position: "insideLeft",
                offset: 2,
                style: { fontSize: 11, fill: "#64748B" },
              }}
            />
            <Tooltip content={<ForecastTooltip unit={activeUnit} />} />

            {/* P10–P90 Shaded Uncertainty Band */}
            <Area
              type="monotone"
              dataKey="yieldBand"
              stroke="none"
              fill="#10B981"
              fillOpacity={0.18}
              isAnimationActive={false}
              connectNulls={false}
            />

            {/* Historical Observed Yield */}
            <Line
              type="monotone"
              dataKey="historicalYield"
              stroke="#0F172A"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
              connectNulls={false}
            />

            {/* Baseline Forecast P50 */}
            <Line
              type="monotone"
              dataKey="yieldP50"
              stroke="#059669"
              strokeWidth={2.25}
              dot={{ r: 3, fill: "#059669" }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
              connectNulls={false}
            />

            {/* Optional Scenario Simulation P50 */}
            {simulatedForecast && simulatedForecast.length > 0 && (
              <Line
                type="monotone"
                dataKey="simYieldP50"
                stroke="#D97706"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 3, fill: "#D97706" }}
                isAnimationActive={false}
                connectNulls={false}
              />
            )}

            {/* Footnote Markers on Historical Series */}
            {footnotePoints.map((pt) => (
              <ReferenceDot
                key={`fn-${pt.year}`}
                x={pt.year}
                y={pt.historicalYield as number}
                r={3.5}
                fill="#F59E0B"
                stroke="#FFFFFF"
                strokeWidth={1}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}