"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";

export function ScenarioPanel() {
  const [adjustment, setAdjustment] = useState(12);
  const production = (3.22 * (1 + adjustment / 100)).toFixed(2);

  return (
    <article className="panel scenario-card">
      <div className="panel-heading">
        <div>
          <h2>What-if acreage</h2>
          <p>Explore output sensitivity. Yield stays fixed; harvested area changes.</p>
        </div>
        <span className="tag tag-green">SCENARIO</span>
      </div>
      <div className="area-readout">
        <span>Area harvested (Ha)</span>
        <strong>{(1_344_000 * (1 + adjustment / 100)).toLocaleString()}</strong>
      </div>
      <div className="slider-header">
        <span>Adjustment from baseline</span>
        <strong>{adjustment > 0 ? "+" : ""}{adjustment}%</strong>
      </div>
      <input
        aria-label="Adjust harvested area from baseline"
        type="range"
        min="-50"
        max="50"
        value={adjustment}
        onChange={(event) => setAdjustment(Number(event.target.value))}
        className="scenario-slider"
      />
      <div className="slider-labels"><span>-50%</span><span>Baseline 0%</span><span>+50%</span></div>
      <div className="projection-box">
        <small>Projected production · 2026</small>
        <p>{production}<span> tonnes</span></p>
        <small>P10–P90 &nbsp; 3.39–4.81M tonnes</small>
        <strong>↗ {adjustment > 0 ? "+" : ""}{adjustment}% against baseline</strong>
      </div>
      <button className="text-button" type="button" onClick={() => setAdjustment(0)}>
        <RotateCcw size={12} /> Reset to baseline
      </button>
    </article>
  );
}