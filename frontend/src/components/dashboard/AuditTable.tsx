"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";

const rows = [
  { year: 2021, area: "1,180,000", yield: "22,700", output: "2,702,200", status: "Official" },
  { year: 2022, area: "1,190,000", yield: "23,500", output: "2,796,500", status: "A · Imputed" },
  { year: 2023, area: "1,200,000", yield: "24,300", output: "2,916,000", status: "Official" },
  { year: 2024, area: "1,200,000", yield: "25,100", output: "3,012,000", status: "P50" },
  { year: 2025, area: "1,200,000", yield: "25,800", output: "3,120,000", status: "P50" },
  { year: 2026, area: "1,200,000", yield: "26,800", output: "3,216,000", status: "P50" },
];

export function AuditTable() {
  const [showAll, setShowAll] = useState(false);

  return (
    <article className="panel audit-card">
      <div className="panel-heading">
        <div>
          <h2>Panel &amp; footnote audit</h2>
          <p>Recent observations and baseline projections</p>
        </div>
        <button className="link-button" type="button" onClick={() => setShowAll((value) => !value)}>
          {showAll ? "Show recent" : "View all"} <ArrowUpRight size={12} />
        </button>
      </div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Year</th><th>Area (Ha)</th><th>Yield (Hg/Ha)</th><th>Output (tonnes)</th><th>Status</th></tr></thead>
          <tbody>
            {(showAll ? [...rows].reverse() : rows).map((row) => (
              <tr key={row.year} className={row.status.includes("Imputed") ? "imputed-row" : ""}>
                <td>{row.year}</td><td>{row.area}</td><td>{row.yield}</td><td>{row.output}</td><td>{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fine-print">A = aggregate / imputed &nbsp;·&nbsp; 10,000 Hg/Ha = 1 tonne/Ha</p>
    </article>
  );
}