"use client";

import { useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import { ComparisonChart } from "@/components/dashboard/ForecastChart";
import { KpiRow } from "@/components/dashboard/KpiRow";
import { QueryBar } from "@/components/layout/QueryBar";
import { SidebarNav } from "@/components/layout/SidebarNav";
import type { Metric } from "@/types/workspace";

type ComparisonMode = "regions" | "crops";

type RankingItem = {
  label: string;
  value: string;
  width: number;
  tone: "green" | "blue" | "slate";
};

const regionalMetrics: Metric[] = [
  { label: "Ghana · P50 yield", value: "2.68", unit: "tonnes/Ha · 2026", badge: "+10.3% vs. 2023", note: "Baseline series", tone: "blue" },
  { label: "Nigeria · P50 yield", value: "2.11", unit: "tonnes/Ha · 2026", badge: "+9.9% vs. 2023", note: "Compared series", tone: "slate" },
  { label: "Kenya · P50 yield", value: "2.92", unit: "tonnes/Ha · 2026", badge: "+12.3% vs. 2023", note: "Highest projected yield", tone: "green" },
  { label: "Projected yield spread", value: "0.81", unit: "tonnes/Ha · 2026", badge: "Kenya − Nigeria", note: "P50 difference, not uncertainty", tone: "slate" },
];

const cropMetrics: Metric[] = [
  { label: "Ghana · Maize P50", value: "2.68", unit: "tonnes/Ha · 2026", badge: "+10.3% vs. 2023", note: "Baseline crop", tone: "blue" },
  { label: "Ghana · Rice P50", value: "4.25", unit: "tonnes/Ha · 2026", badge: "+6.3% vs. 2023", note: "Highest projected yield", tone: "green" },
  { label: "Ghana · Sorghum P50", value: "1.48", unit: "tonnes/Ha · 2026", badge: "+5.7% vs. 2023", note: "Compared crop", tone: "slate" },
  { label: "Projected yield spread", value: "2.77", unit: "tonnes/Ha · 2026", badge: "Rice − Sorghum", note: "P50 difference, not uncertainty", tone: "slate" },
];

const regionalRows = [
  ["Ghana · baseline", "2.43", "2.68", "2.31–3.05", "+10.3%", "3,216,000", "94%"],
  ["Nigeria", "1.92", "2.11", "1.78–2.47", "+9.9%", "13,082,000", "88%"],
  ["Kenya", "2.60", "2.92", "2.45–3.39", "+12.3%", "5,848,000", "91%"],
];

const cropRows = [
  ["Maize", "2.43", "2.68", "2.31–3.05", "+10.3%"],
  ["Rice", "4.00", "4.25", "3.82–4.78", "+6.3%"],
  ["Sorghum", "1.40", "1.48", "1.25–1.77", "+5.7%"],
];

const regionalRanking: RankingItem[] = [
  { label: "Kenya", value: "2.92", width: 86, tone: "green" },
  { label: "Ghana", value: "2.68", width: 78, tone: "blue" },
  { label: "Nigeria", value: "2.11", width: 62, tone: "slate" },
];

const cropRanking: RankingItem[] = [
  { label: "Rice", value: "4.25", width: 86, tone: "green" },
  { label: "Maize", value: "2.68", width: 54, tone: "blue" },
  { label: "Sorghum", value: "1.48", width: 30, tone: "slate" },
];

export default function ComparePage() {
  const [mode, setMode] = useState<ComparisonMode>("regions");
  const isRegionalComparison = mode === "regions";
  const comparison = isRegionalComparison
    ? {
        metrics: regionalMetrics,
        rows: regionalRows,
        ranking: regionalRanking,
        tableHeaders: ["Country / region", "2023 (t/Ha)", "2026 P50 (t/Ha)", "P10–P90 (t/Ha)", "Change vs. 2023", "2026 output (tonnes)", "Official coverage"],
        selectionNotice: "Include regional aggregates (+) · 3 countries selected",
        chartDescription: "Maize · Annual yield (tonnes/Ha) · Common window 2009–2026",
        legend: ["Ghana", "Nigeria", "Kenya"],
        insightTitle: "Kenya leads this cohort",
        insight: "Its median yield is 9.0% above Ghana. Compare uncertainty bounds before treating the ranking as a clear separation.",
        finePrint: "Regional aggregates (+) are excluded to avoid double counting.",
        exportHeaders: ["Country", "2023 yield", "2026 P50", "P10-P90", "Change", "2026 output", "Official coverage"],
      }
    : {
        metrics: cropMetrics,
        rows: cropRows,
        ranking: cropRanking,
        tableHeaders: ["Crop", "2023 (t/Ha)", "2026 P50 (t/Ha)", "P10–P90 (t/Ha)", "Change vs. 2023"],
        selectionNotice: "Ghana selected · 3 crops compared",
        chartDescription: "Ghana · Annual crop yield (tonnes/Ha) · Common window 2009–2026",
        legend: ["Maize", "Rice", "Sorghum"],
        insightTitle: "Rice leads this cohort",
        insight: "Its median yield is 2.77 tonnes/Ha above sorghum. Compare uncertainty bounds before treating the ranking as a clear separation.",
        finePrint: "Crop yields share a unit and region; they are illustrative and do not compare total production.",
        exportHeaders: ["Crop", "2023 yield", "2026 P50", "P10-P90", "Change"],
      };

  const download = () => {
    const csv = [comparison.exportHeaders.join(","), ...comparison.rows.map((row) => row.join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "agricast-comparison.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app-shell">
      <SidebarNav activePage="compare" />
      <main className="workspace-main">
        <header className="page-header">
          <div><p className="eyebrow">Workspace / Crop intelligence</p><h1>Regional &amp; Crop Comparison</h1><p className="page-description">Compare regions and crops on common ground.</p></div>
          <div className="header-status"><span className="tag tag-green"><span className="status-dot" /> Illustrative research data</span><small>FAOSTAT panel · Annual resolution</small></div>
        </header>
        <div className="mode-tabs" role="tablist" aria-label="Comparison mode">
          <button id="regions-tab" aria-controls="comparison-panel" role="tab" aria-selected={isRegionalComparison} className={isRegionalComparison ? "selected" : ""} onClick={() => setMode("regions")}>Compare regions</button>
          <button id="crops-tab" aria-controls="comparison-panel" role="tab" aria-selected={!isRegionalComparison} className={!isRegionalComparison ? "selected" : ""} onClick={() => setMode("crops")}>Compare crops</button>
          <span>{isRegionalComparison ? "Same crop · shared unit · aligned years" : "Same region · shared unit · aligned years"}</span>
        </div>
        <div id="comparison-panel" role="tabpanel" aria-labelledby={isRegionalComparison ? "regions-tab" : "crops-tab"}>
          <QueryBar page="compare" comparisonMode={mode} onExport={download} />
          <p className="data-notice"><span className="status-dot" /> {comparison.selectionNotice}</p>
          <KpiRow metrics={comparison.metrics} />
          <section className="comparison-grid">
          <article className="panel chart-card">
            <div className="panel-heading"><div><h2>Yield trajectories</h2><p>{comparison.chartDescription}</p></div><span className="tag tag-green">Observed + P50</span></div>
            <div className="chart-legend">
              {comparison.legend.map((label, index) => (
                <span key={label}><i className={`legend-line ${["blue", "slate", "green"][index]}`} /> {label}</span>
              ))}
              {isRegionalComparison && <span className="legend-history">Forecast <b>Ghana P10–P90</b></span>}
            </div>
            <div className="chart-container compare-chart"><ComparisonChart mode={mode} /></div>
            <p className="fine-print">
              {isRegionalComparison
                ? "Dashed segments are projections. Shaded uncertainty is shown for the Ghana baseline."
                : "All values are illustrative projections; shaded uncertainty is not shown for these crop series."}
            </p>
          </article>
          <article className="panel ranking-card">
            <h2>2026 at a glance</h2><p className="card-subtitle">Projected median yield · tonnes/Ha</p>
            {comparison.ranking.map(({ label, value, width, tone }, index) => (
              <div className="rank-item" key={label}>
                <div><span>{String(index + 1).padStart(2, "0")} &nbsp;{label}</span><strong className={`tone-${tone}`}>{value}</strong></div>
                <div className="rank-track"><span className={`rank-${tone}`} style={{ width: `${width}%` }} /></div>
              </div>
            ))}
            <div className="insight-callout"><strong>{comparison.insightTitle}</strong><br />{comparison.insight}</div>
            <p className="fine-print">Ranked on yield, not total output.</p>
          </article>
          </section>
          <article className="panel comparison-table-card">
            <div className="panel-heading"><div><h2>Compare the underlying numbers</h2><p>{isRegionalComparison ? "Observed through 2023 · Baseline acreage held fixed for projected output" : "Ghana · Observed through 2023 · Yield in tonnes per hectare"}</p></div><span className="tag tag-green">{isRegionalComparison ? "maize · +3 years" : "3 crops · +3 years"}</span></div>
            <div className="table-scroll"><table><thead><tr>{comparison.tableHeaders.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{comparison.rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={`${row[0]}-${index}`}>{cell}</td>)}</tr>)}</tbody></table></div>
            <p className="fine-print">{comparison.finePrint}</p>
            <button type="button" className="text-button" onClick={download}><ArrowDownToLine size={13} /> Export comparison</button>
          </article>
        </div>
        <PageFooter />
      </main>
    </div>
  );
}

function PageFooter() {
  return <footer className="page-footer"><span>FAOSTAT panel · Illustrative values, not an operational forecast</span><span>LightGBM Quantile v1.0 &nbsp;|&nbsp; Research workspace</span></footer>;
}
