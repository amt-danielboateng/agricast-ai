"use client";

import { useState } from "react";
import { ArrowDownToLine, RotateCcw } from "lucide-react";
import { HistoryChart } from "@/components/dashboard/ForecastChart";
import { KpiRow } from "@/components/dashboard/KpiRow";
import { QueryBar } from "@/components/layout/QueryBar";
import { SidebarNav } from "@/components/layout/SidebarNav";
import type { Metric } from "@/types/workspace";

const metrics: Metric[] = [
  { label: "Annual observations", value: "63", unit: "1961–2023", badge: "100% year coverage", note: "No missing years in selected series", tone: "slate" },
  { label: "Official observations", value: "59", unit: "records · 94% of series", badge: "Official source values", note: "Rounded share of usable records", tone: "green" },
  { label: "Imputed observations", value: "4", unit: "records · 6% of series", badge: "A · Aggregate / imputed", note: "Footnotes retained in exports", tone: "orange" },
  { label: "Latest observed yield", value: "24,300", unit: "Hg/Ha · 2023", badge: "2.43 tonnes/Ha", note: "+3.4% vs. 2022", tone: "blue" },
];

const historyRows = [
  ["2018", "Ghana", "maize", "1,080,000", "22,400", "2,419,200", "Official"],
  ["2019", "Ghana", "maize", "1,100,000", "21,900", "2,409,000", "Official"],
  ["2020", "Ghana", "maize", "1,150,000", "23,700", "2,725,500", "Official"],
  ["2021", "Ghana", "maize", "1,180,000", "22,900", "2,702,200", "Official"],
  ["2022", "Ghana", "maize", "1,190,000", "23,500", "2,796,500", "A · Imputed"],
  ["2023", "Ghana", "maize", "1,200,000", "24,300", "2,916,000", "Official"],
];

export default function HistoryPage() {
  const [selected, setSelected] = useState(4);
  const [showAll, setShowAll] = useState(false);
  const download = () => {
    const csv = [["Year", "Country", "Crop", "Area harvested (Ha)", "Yield (Hg/Ha)", "Production (tonnes)", "Status"], ...historyRows].map((row) => row.join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "agricast-history.csv"; link.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="app-shell">
      <SidebarNav activePage="history" />
      <main className="workspace-main">
        <header className="page-header"><div><p className="eyebrow">Workspace / Crop intelligence</p><h1>Historical Data Explorer</h1><p className="page-description">Inspect the evidence behind every forecast.</p></div><div className="header-status"><span className="tag tag-green"><span className="status-dot" /> Illustrative research data</span><small>FAOSTAT panel · Annual resolution</small></div></header>
        <QueryBar page="history" onExport={download} />
        <div className="history-tools"><span>Source panel only · No forecasts or simulated values</span><span><button className="text-button" onClick={() => setSelected(4)}><RotateCcw size={12} /> Reset filters</button><button className="text-button" onClick={download}><ArrowDownToLine size={12} /> Export CSV / JSON</button></span></div>
        <KpiRow metrics={metrics} />
        <section className="history-layout">
          <article className="panel chart-card history-chart-card">
            <div className="panel-heading"><div><h2>The long view</h2><p>Ghana · maize &nbsp;/&nbsp; Yield (Hg/Ha)</p></div><span className="tag tag-green">Full history · 1961–2023</span></div>
            <div className="chart-legend"><span><i className="legend-line blue" /> Reported yield</span><span><i className="legend-dot orange-dot" /> A · Aggregate / imputed</span></div>
            <div className="chart-container history-chart"><HistoryChart /></div>
            <button type="button" className="inspect-strip" onClick={() => setSelected((selected + 1) % historyRows.length)}>↔ Click a year to inspect <strong>{historyRows[selected][0]}</strong></button>
            <p className="fine-print">Select an observation to inspect its values, units, and source status.</p>
          </article>
          <article className="panel observation-card">
            <div className="panel-heading"><h2>Observation details</h2><span className="tag tag-slate">{historyRows[selected][0]}</span></div>
            <span className="tag tag-orange">A · Aggregate / imputed</span>
            <dl className="observation-list"><div><dt>Country / crop</dt><dd>Ghana / maize</dd></div><div><dt>Area harvested (Ha)</dt><dd>{historyRows[selected][3]}</dd></div><div><dt>Yield (Hg/Ha)</dt><dd>{historyRows[selected][4]}</dd></div><div><dt>Production (tonnes)</dt><dd>{historyRows[selected][5]}</dd></div></dl>
            <div className="reconciliation"><strong>Unit reconciliation</strong><br />23,500 Hg/Ha ÷ 10,000 = 2.35 t/Ha<br />1,190,000 Ha × 2.35 t/Ha<br />= 2,796,500 tonnes</div>
            <p className="fine-print">Footnote metadata is preserved alongside the original value.</p>
          </article>
        </section>
        <article className="panel coverage-card"><div className="panel-heading"><div><h2>Coverage &amp; source quality</h2><p>59 official &nbsp;·&nbsp; 4 imputed &nbsp;·&nbsp; 0 missing</p></div></div><div className="coverage-bars" aria-label="Annual source quality coverage">{Array.from({ length: 63 }, (_, index) => <span key={index} className={index === 9 || index === 24 || index === 43 || index === 59 ? "imputed" : "official"} />)}</div><div className="coverage-labels"><span>1961</span><span>One cell = one year · Green: official / Amber: A</span><span>2023</span></div></article>
        <article className="panel structured-card">
          <div className="panel-heading"><div><h2>Structured panel</h2><p>Native schema · Original yield units retained · Selected observation highlighted</p></div><span><button className="text-button" onClick={() => setShowAll((value) => !value)}>⌕ Search year or footnote</button><button className="text-button" onClick={download}><ArrowDownToLine size={12} /> Export selection</button></span></div>
          <div className="table-scroll"><table><thead><tr><th>Year ↕</th><th>Country</th><th>Crop</th><th>Area harvested (Ha)</th><th>Yield (Hg/Ha)</th><th>Production (tonnes)</th><th>Value_footnotes</th></tr></thead><tbody>{(showAll ? [...historyRows].reverse() : historyRows).map((row) => { const rowIndex = historyRows.findIndex((item) => item[0] === row[0]); return <tr onClick={() => setSelected(rowIndex)} key={row[0]} className={`${row[6].includes("Imputed") ? "imputed-row" : ""} ${selected === rowIndex ? "selected-row" : ""}`}>{row.map((cell, cellIndex) => <td key={`${row[0]}-${cellIndex}`}>{cell}</td>)}</tr>; })}</tbody></table></div>
          <p className="fine-print">Showing latest 6 of 63 annual records</p>
        </article>
        <footer className="page-footer"><span>FAOSTAT panel · Illustrative values, not an operational forecast</span><span>LightGBM Quantile v1.0 &nbsp;|&nbsp; Research workspace</span></footer>
      </main>
    </div>
  );
}
