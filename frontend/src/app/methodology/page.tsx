"use client";

import { useState } from "react";
import { ArrowDownToLine, ExternalLink } from "lucide-react";
import { BacktestChart } from "@/components/dashboard/ForecastChart";
import { KpiRow } from "@/components/dashboard/KpiRow";
import { QueryBar } from "@/components/layout/QueryBar";
import { SidebarNav } from "@/components/layout/SidebarNav";
import type { Metric } from "@/types/workspace";

const metrics: Metric[] = [
  { label: "Median forecast error", value: "8.4%", unit: "sMAPE · +1 Yr", badge: "↓ 30.6% vs. naive", note: "Last-observed baseline: 12.1%", tone: "slate" },
  { label: "Mean absolute error", value: "0.18", unit: "tonnes/Ha · +1 Yr", badge: "1,800 Hg/Ha", note: "Error in original yield units", tone: "slate" },
  { label: "Interval coverage", value: "80%", unit: "P10–P90 · +1 Yr", badge: "8 of 10 targets inside", note: "Nominal target: 80%", tone: "orange" },
  { label: "Validation targets", value: "10", unit: "annual targets / horizon", badge: "2014–2023", note: "30 predictions across 3 horizons", tone: "green" },
];

const accuracyRows = [
  ["+1 Yr", "8.4%", "0.18", "12.1%", "30.6%", "80% · 8/10", "10"],
  ["+3 Yrs", "11.7%", "0.27", "16.8%", "30.4%", "80% · 8/10", "10"],
  ["+5 Yrs", "15.2%", "0.39", "21.5%", "29.3%", "70% · 7/10", "10"],
];

export default function MethodologyPage() {
  const [notice, setNotice] = useState("");
  const download = () => {
    const csv = [["Horizon", "sMAPE", "MAE (tonnes/Ha)", "Naive sMAPE", "Improvement", "P10-P90 coverage", "Targets"], ...accuracyRows].map((row) => row.join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "agricast-validation-report.csv"; link.click(); URL.revokeObjectURL(url);
    setNotice("Validation summary exported.");
  };

  return (
    <div className="app-shell">
      <SidebarNav activePage="methodology" />
      <main className="workspace-main">
        <header className="page-header"><div><p className="eyebrow">Workspace / Crop intelligence</p><h1>Model Backtest &amp; Methodology</h1><p className="page-description">Understand model performance, uncertainty, and limitations.</p></div><div className="header-status"><span className="tag tag-green"><span className="status-dot" /> Illustrative research data</span><small>FAOSTAT panel · Annual resolution</small></div></header>
        <QueryBar page="methodology" onExport={download} />
        <p className="data-notice"><span className="status-dot" /> Rolling-origin evaluation · Expanding training window · No random split</p>
        {notice && <p className="inline-notice" role="status">{notice}</p>}
        <KpiRow metrics={metrics} />
        <section className="method-chart-layout">
          <article className="panel chart-card">
            <div className="panel-heading"><div><h2>How well did the model anticipate yield?</h2><p>Out-of-sample predictions · Ghana / maize · Yield (tonnes/Ha)</p></div><span className="tag tag-green">+1 Yr</span></div>
            <div className="chart-legend"><span><i className="legend-line blue" /> Observed</span><span><i className="legend-line orange dashed" /> Predicted P50</span><span><i className="legend-area" /> P10–P90</span></div>
            <div className="chart-container backtest-chart"><BacktestChart /></div>
            <p className="fine-print">◉ Red markers: observed yield outside the 80% prediction interval.</p>
          </article>
          <article className="panel validation-card"><h2>Validate forward, never backward</h2><p>Each origin uses only data available at that time. The training window expands annually.</p><h3>Illustrative +1 year folds</h3>{["1961–2013", "1961–2014", "1961–2015", "1961–2022"].map((fold, index) => <div className="fold-row" key={fold}><span>{fold}</span><div className="fold-track"><span style={{ width: `${68 + index * 6}%` }} /></div><strong>↗ {2014 + index}</strong></div>)}<div className="warning-callout">10 targets per horizon is a small sample. Treat coverage and model rankings as indicative, not definitive.</div><p className="fine-print positive-note">No forecast-year observations enter training.</p></article>
        </section>
        <article className="panel accuracy-card">
          <div className="panel-heading"><div><h2>Accuracy across forecast horizons</h2><p>Same evaluation target years across horizons · Metrics on P50 unless noted</p></div><span className="fine-print">Baseline: last observed yield</span></div>
          <div className="table-scroll"><table><thead><tr><th>Horizon</th><th>sMAPE ↓</th><th>MAE (tonnes/Ha) ↓</th><th>Naive sMAPE ↓</th><th>Improvement ↑</th><th>P10–P90 coverage</th><th>Targets</th></tr></thead><tbody>{accuracyRows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={`${row[0]}-${index}`}>{cell}</td>)}</tr>)}</tbody></table></div>
          <p className="warning-text">Longer horizons carry more uncertainty. The +5 year interval undercovers the nominal 80% target in this sample.</p>
        </article>
        <section className="limits-grid">
          <article className="panel process-card"><h2>Inside the forecasting engine</h2>{[
            ["B1", "Build a longitudinal panel", "Annual country × crop × year observations. Keep area, yield, production, and value_footnotes together."],
            ["B2", "Engineer backward-looking signals", "Lagged yield, rolling means, acreage growth, and volatility. Fit preprocessing on each training window only."],
            ["B3", "Estimate three conditional quantiles", "LightGBM quantile models produce P10, P50, and P90 for +1, +3, and +5 years. Audit quantile ordering."],
            ["B4", "Translate yield into production", "Production (tonnes) = yield (Hg/Ha) × area (Ha) ÷ 10,000. Scenario acreage changes do not alter predicted yield."],
          ].map(([step, title, copy]) => <div className="process-step" key={step}><strong>{step}</strong><div><h3>{title}</h3><p>{copy}</p></div></div>)}</article>
          <article className="panel limits-card"><h2>Know the limits before you act</h2><h3>Uncertainty is not a guarantee</h3><p>P10–P90 is an 80% prediction interval, not a promise that every future observation will fall inside it.</p><h3>Historical patterns can break</h3><p>Weather shocks, conflict, crop disease, and policy changes may not be captured by lagged panel features.</p><h3>Source quality matters</h3><p>Aggregate / imputed observations remain flagged. SHAP attribution describes model association, not causation.</p><div className="research-callout"><strong>Research model · not a live performance report</strong><br />All metrics shown are illustrative. Re-evaluate on the deployed dataset before operational decisions.</div><div className="resource-links"><button onClick={download}>Model card <ArrowDownToLine size={12} /></button><button onClick={() => setNotice("Feature dictionary is not yet connected.")}>Feature dictionary <ExternalLink size={12} /></button><button onClick={() => setNotice("Data notes are included in the exported validation report.")}>Data notes <ExternalLink size={12} /></button></div></article>
        </section>
        <footer className="page-footer"><span>FAOSTAT panel · Illustrative values, not an operational forecast</span><span>LightGBM Quantile v1.0 &nbsp;|&nbsp; Research workspace</span></footer>
      </main>
    </div>
  );
}
