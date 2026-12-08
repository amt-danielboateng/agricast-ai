"use client";

import { useState } from "react";
import { Download, ChevronDown } from "lucide-react";
import type { WorkspacePage } from "@/types/workspace";

type Props = {
  page: WorkspacePage;
  onExport: () => void;
  comparisonMode?: "regions" | "crops";
};

function FilterField({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: string[];
}) {
  const [selected, setSelected] = useState(value);

  return (
    <label className="filter-field">
      <span>{label}</span>
      <span className="filter-select-wrap">
        <select value={selected} onChange={(event) => setSelected(event.target.value)}>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
        <ChevronDown size={12} aria-hidden="true" />
      </span>
    </label>
  );
}

const common = {
  country: ["Ghana", "Nigeria", "Kenya", "Americas", "Asia"],
  crop: ["maize", "rice", "wheat", "cassava"],
  metric: ["Yield · tonnes/Ha", "Yield · Hg/Ha", "Production · tonnes"],
};

export function QueryBar({ page, onExport, comparisonMode = "regions" }: Props) {
  const fields: [string, string, string[]][] = page === "forecast"
    ? [
        ["Country / region", "Ghana", common.country],
        ["Crop category", "maize", common.crop],
        ["Forecast horizon", "+1 Yr · +3 Yrs · +5 Yrs", ["+1 Yr", "+3 Yrs", "+5 Yrs"]],
        ["Metric & unit", common.metric[0], common.metric],
      ]
    : page === "compare"
      ? comparisonMode === "crops"
        ? [
            ["Country / region", "Ghana", common.country],
            ["Crop categories", "maize · rice · sorghum", ["maize · rice · sorghum", "maize · rice", "maize · sorghum"]],
            ["Time window", "2009–2026", ["2009–2026", "2014–2026", "2019–2026"]],
            ["Metric & unit", common.metric[0], common.metric],
          ]
        : [
            ["Countries / regions", "Ghana · Nigeria · Kenya", ["Ghana · Nigeria · Kenya", "Ghana · Nigeria", "Ghana · Kenya"]],
            ["Crop category", "maize", common.crop],
            ["Time window", "2009–2026", ["2009–2026", "2014–2026", "2019–2026"]],
            ["Metric & unit", common.metric[0], common.metric],
          ]
      : page === "history"
        ? [
            ["Country / region", "Ghana", common.country],
            ["Crop category", "maize", common.crop],
            ["Year range", "1961 → 2023", ["1961 → 2023", "1990 → 2023", "2000 → 2023"]],
            ["Metric & unit", "Yield · Hg/Ha", common.metric],
            ["Quality filter", "All records", ["All records", "Official only", "Imputed only"]],
          ]
        : [
            ["Country / crop", "Ghana / maize", ["Ghana / maize", "Nigeria / maize", "Kenya / maize"]],
            ["Model", "LightGBM Quantile v1.0", ["LightGBM Quantile v1.0", "Baseline model"]],
            ["Evaluation target years", "2014–2023", ["2014–2023", "2018–2023", "2020–2023"]],
            ["Selected horizon", "+1 Yr · +3 · +5", ["+1 Yr", "+3 Yrs", "+5 Yrs"]],
          ];

  return (
    <div className={`query-bar ${page === "history" ? "query-bar-wide" : ""}`}>
      {fields.map(([label, value, options]) => (
        <FilterField
          key={label}
          label={label}
          value={value}
          options={options}
        />
      ))}
      <button className="export-button" type="button" onClick={onExport}>
        <Download size={14} />
        <span>Export</span>
        <small>CSV / JSON</small>
      </button>
    </div>
  );
}