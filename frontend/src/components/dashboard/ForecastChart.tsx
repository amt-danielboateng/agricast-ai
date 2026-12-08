"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const forecastData = [
  { year: 2009, observed: 1.68 },
  { year: 2011, observed: 1.79 },
  { year: 2013, observed: 1.72 },
  { year: 2015, observed: 2.04 },
  { year: 2017, observed: 1.95 },
  { year: 2019, observed: 2.16 },
  { year: 2021, observed: 2.01 },
  { year: 2022, observed: 2.34 },
  { year: 2023, observed: 2.43, forecast: 2.43, low: 2.43, band: 0.02 },
  { year: 2024, forecast: 2.5, low: 2.33, band: 0.35 },
  { year: 2025, forecast: 2.59, low: 2.38, band: 0.42 },
  { year: 2026, forecast: 2.68, low: 2.42, band: 0.48 },
];

const historyData = [
  { year: 1961, value: 8.7 }, { year: 1965, value: 9.5 },
  { year: 1970, value: 8.2 }, { year: 1975, value: 11.6 },
  { year: 1980, value: 11.8 }, { year: 1985, value: 10.1 },
  { year: 1990, value: 13.7 }, { year: 1995, value: 13.2 },
  { year: 2000, value: 14.8 }, { year: 2005, value: 14.4 },
  { year: 2010, value: 17.1 }, { year: 2013, value: 15.8 },
  { year: 2016, value: 18.6 }, { year: 2018, value: 17.2 },
  { year: 2020, value: 20.8 }, { year: 2021, value: 21.3 },
  { year: 2022, value: 23.5 }, { year: 2023, value: 24.3 },
];

const compareData = [
  { year: 2009, ghana: 1.65, nigeria: 1.52, kenya: 1.49 },
  { year: 2011, ghana: 1.79, nigeria: 1.61, kenya: 1.58 },
  { year: 2013, ghana: 1.71, nigeria: 1.55, kenya: 1.74 },
  { year: 2015, ghana: 2.02, nigeria: 1.82, kenya: 1.95 },
  { year: 2017, ghana: 1.92, nigeria: 1.77, kenya: 1.85 },
  { year: 2019, ghana: 2.19, nigeria: 1.82, kenya: 2.28 },
  { year: 2021, ghana: 2.04, nigeria: 1.86, kenya: 2.17 },
  { year: 2023, ghana: 2.43, nigeria: 1.92, kenya: 2.6 },
  { year: 2026, ghana: 2.68, nigeria: 2.11, kenya: 2.92 },
];

const cropCompareData = [
  { year: 2009, maize: 1.65, rice: 3.2, sorghum: 1.1 },
  { year: 2011, maize: 1.79, rice: 3.3, sorghum: 1.15 },
  { year: 2013, maize: 1.71, rice: 3.15, sorghum: 1.2 },
  { year: 2015, maize: 2.02, rice: 3.55, sorghum: 1.25 },
  { year: 2017, maize: 1.92, rice: 3.7, sorghum: 1.3 },
  { year: 2019, maize: 2.19, rice: 3.85, sorghum: 1.32 },
  { year: 2021, maize: 2.04, rice: 3.75, sorghum: 1.32 },
  { year: 2023, maize: 2.43, rice: 4, sorghum: 1.4 },
  { year: 2026, maize: 2.68, rice: 4.25, sorghum: 1.48 },
];

const backtestData = [
  { year: 2014, observed: 2.04, predicted: 1.82, low: 1.55, band: 0.42 },
  { year: 2015, observed: 1.99, predicted: 1.72, low: 1.48, band: 0.42 },
  { year: 2016, observed: 2.1, predicted: 1.92, low: 1.64, band: 0.5 },
  { year: 2017, observed: 1.91, predicted: 2.08, low: 1.79, band: 0.5 },
  { year: 2018, observed: 2.22, predicted: 1.9, low: 1.65, band: 0.52 },
  { year: 2019, observed: 2.08, predicted: 2.34, low: 2.02, band: 0.55 },
  { year: 2020, observed: 2.3, predicted: 2.12, low: 1.82, band: 0.53 },
  { year: 2021, observed: 2.24, predicted: 2.43, low: 2.1, band: 0.5 },
  { year: 2022, observed: 2.31, predicted: 2.18, low: 1.86, band: 0.58 },
  { year: 2023, observed: 2.42, predicted: 2.52, low: 2.2, band: 0.55 },
];

export function YieldChart() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={forecastData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="#e8eeeb" vertical={false} />
        <XAxis dataKey="year" type="number" domain={[2009, 2026]} ticks={[2009, 2013, 2017, 2021, 2023, 2026]} tickLine={false} axisLine={false} tick={{ fill: "#718078", fontSize: 10 }} />
        <YAxis domain={[0, 3.2]} ticks={[0, 1, 2, 3]} tickLine={false} axisLine={false} tick={{ fill: "#718078", fontSize: 10 }} />
        <Tooltip formatter={(value) => [Number(value).toFixed(2), "Yield (tonnes/Ha)"]} labelFormatter={(label) => `Year ${label}`} />
        <Area dataKey="low" stackId="range" stroke="none" fill="transparent" isAnimationActive={false} />
        <Area dataKey="band" stackId="range" stroke="none" fill="#f3cda9" fillOpacity={0.45} isAnimationActive={false} />
        <Line dataKey="observed" name="Observed" type="monotone" stroke="#2864ff" strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} connectNulls />
        <Line dataKey="forecast" name="Forecast P50" type="monotone" stroke="#e88725" strokeWidth={2.2} strokeDasharray="5 4" dot={false} connectNulls />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function HistoryChart() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={historyData} margin={{ top: 10, right: 14, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="#e8eeeb" vertical={false} />
        <XAxis dataKey="year" type="number" domain={[1961, 2023]} ticks={[1961, 1970, 1980, 1990, 2000, 2010, 2023]} tickLine={false} axisLine={false} tick={{ fill: "#718078", fontSize: 10 }} />
        <YAxis domain={[0, 30]} ticks={[0, 5, 10, 15, 20, 25, 30]} tickLine={false} axisLine={false} tick={{ fill: "#718078", fontSize: 10 }} />
        <Tooltip formatter={(value) => [`${Number(value).toFixed(1)} Hg/Ha`, "Reported yield"]} labelFormatter={(label) => `Year ${label}`} />
        <Line dataKey="value" type="monotone" stroke="#2864ff" strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function ComparisonChart({ mode = "regions" }: { mode?: "regions" | "crops" }) {
  const isCropComparison = mode === "crops";
  const series = isCropComparison
    ? [
        { dataKey: "maize", name: "Maize", color: "#2864ff" },
        { dataKey: "rice", name: "Rice", color: "#087857" },
        { dataKey: "sorghum", name: "Sorghum", color: "#64748b" },
      ]
    : [
        { dataKey: "ghana", name: "Ghana", color: "#2864ff" },
        { dataKey: "nigeria", name: "Nigeria", color: "#64748b" },
        { dataKey: "kenya", name: "Kenya", color: "#087857" },
      ];

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={isCropComparison ? cropCompareData : compareData} margin={{ top: 10, right: 14, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="#e8eeeb" vertical={false} />
        <XAxis dataKey="year" type="number" domain={[2009, 2026]} ticks={[2009, 2013, 2017, 2021, 2026]} tickLine={false} axisLine={false} tick={{ fill: "#718078", fontSize: 10 }} />
        <YAxis domain={isCropComparison ? [0, 5] : [1, 3.5]} ticks={isCropComparison ? [0, 1, 2, 3, 4, 5] : [1, 1.5, 2, 2.5, 3, 3.5]} tickLine={false} axisLine={false} tick={{ fill: "#718078", fontSize: 10 }} />
        <Tooltip formatter={(value) => [Number(value).toFixed(2), "Yield (tonnes/Ha)"]} labelFormatter={(label) => `Year ${label}`} />
        {series.map((item) => (
          <Line key={item.dataKey} dataKey={item.dataKey} name={item.name} type="monotone" stroke={item.color} strokeWidth={2} dot={false} />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function BacktestChart() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={backtestData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="#e8eeeb" vertical={false} />
        <XAxis dataKey="year" type="number" domain={[2014, 2023]} ticks={[2014, 2016, 2018, 2020, 2021, 2023]} tickLine={false} axisLine={false} tick={{ fill: "#718078", fontSize: 10 }} />
        <YAxis domain={[1, 3]} ticks={[1, 1.5, 2, 2.5, 3]} tickLine={false} axisLine={false} tick={{ fill: "#718078", fontSize: 10 }} />
        <Tooltip formatter={(value) => [Number(value).toFixed(2), "Yield (tonnes/Ha)"]} labelFormatter={(label) => `Year ${label}`} />
        <Area dataKey="low" stackId="backtest" stroke="none" fill="transparent" isAnimationActive={false} />
        <Area dataKey="band" stackId="backtest" stroke="none" fill="#f3cda9" fillOpacity={0.45} isAnimationActive={false} />
        <Line dataKey="observed" name="Observed" type="monotone" stroke="#2864ff" strokeWidth={2.2} dot={{ r: 2, fill: "#fff", strokeWidth: 2 }} />
        <Line dataKey="predicted" name="Predicted P50" type="monotone" stroke="#e88725" strokeWidth={2} strokeDasharray="5 4" dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}