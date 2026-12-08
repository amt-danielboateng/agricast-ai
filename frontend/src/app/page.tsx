"use client";

import { useState } from "react";
import { Download, Sparkles } from "lucide-react";
import { AuditTable } from "@/components/dashboard/AuditTable";
import { DriversCard } from "@/components/dashboard/DriversCard";
import { YieldChart } from "@/components/dashboard/ForecastChart";
import { KpiRow } from "@/components/dashboard/KpiRow";
import { ScenarioPanel } from "@/components/dashboard/ScenarioPanel";
import { QueryBar } from "@/components/layout/QueryBar";
import { SidebarNav } from "@/components/layout/SidebarNav";
import type { Metric } from "@/types/workspace";

const metrics: Metric[] = [
  { label: "Latest observed yield", value: "2.43", unit: "tonnes/Ha", note: "2023 · +3.4% vs. 2022", badge: "Official", tone: "slate" },
  { label: "Projected median yield", value: "2.68", unit: "tonnes/Ha · 2026 · P50", note: "P10–P90 · 2.31–3.05 tonnes/Ha", badge: "+10.3% vs. 2023", tone: "orange" },
  { label: "Projected production", value: "3.22M", unit: "tonnes · 2026 · Baseline", note: "At 1,200,000 Ha harvested", badge: "+14.9% vs. 5yr avg", tone: "slate" },
  { label: "Backtest accuracy", value: "8.4%", unit: "sMAPE · rolling validation", note: "6% imputed · MAE 0.18 t/Ha", badge: "94% official", tone: "slate" },
];

function downloadCsv() {
  const rows = [
    ["year", "observed_yield_tonnes_ha", "forecast_p50_tonnes_ha"],
    ["2023", "2.43", "2.43"],
    ["2024", "", "2.50"],
    ["2025", "", "2.59"],
    ["2026", "", "2.68"],
  ];
  const csv = rows.map((row) => row.join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "agricast-ghana-maize-forecast.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function Home() {
  const [notice, setNotice] = useState("");

  return (
    <div className="app-shell">
      <SidebarNav activePage="forecast" />
      <main className="workspace-main">
        <header className="page-header">
          <div>
            <p className="eyebrow">Workspace / Crop intelligence</p>
            <h1>Forecasting Studio</h1>
            <p className="page-description">From historical evidence to a clearer view of the next harvest.</p>
          </div>
          <div className="header-status">
            <span className="tag tag-green"><span className="status-dot" /> Illustrative research data</span>
            <small>Ghana / maize · Observed through 2023</small>
          </div>
        </header>

        <section className="query-section" aria-label="Forecast parameters">
          <QueryBar page="forecast" onExport={downloadCsv} />
          <p className="data-notice"><Sparkles size={12} /> Sample values shown for interface preview; connect the API to load live data.</p>
          {notice && <p className="inline-notice" role="status">{notice}</p>}
        </section>

        <KpiRow metrics={metrics} />

        <section className="forecast-layout">
          <article className="panel chart-card">
            <div className="panel-heading">
              <div><h2>Yield outlook</h2><p>Ghana · maize / Historical evidence, probabilistic futures</p></div>
              <span className="tag tag-orange">+3 years · 2026</span>
            </div>
            <div className="chart-legend">
              <span><i className="legend-line blue" /> Observed</span>
              <span><i className="legend-line orange dashed" /> P50</span>
              <span><i className="legend-area" /> P10–P90</span>
              <span className="legend-history">Full history <b>Recent 15 yrs</b></span>
            </div>
            <p className="axis-caption">Yield (tonnes/Ha)</p>
            <div className="chart-container"><YieldChart /></div>
            <p className="fine-print">◉ Forecasted observation · A = aggregate / imputed &nbsp;·&nbsp; Annual series</p>
          </article>
          <ScenarioPanel />
        </section>

        <section className="lower-grid">
          <DriversCard />
          <AuditTable />
        </section>

        <footer className="page-footer">
          <span>FAOSTAT panel · Illustrative values, not an operational forecast</span>
          <span>P10–P90 = 80% prediction interval &nbsp;|&nbsp; Annual resolution</span>
        </footer>
      </main>
      {notice && <button className="sr-only" onClick={() => setNotice("")}>Dismiss</button>}
      <div className="mobile-export">
        <button type="button" onClick={downloadCsv}><Download size={15} /> Export</button>
      </div>
    </div>
  );
}
