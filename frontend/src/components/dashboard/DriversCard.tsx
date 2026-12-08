const drivers = [
  { label: "yield_lag_1", value: 0.24 },
  { label: "yield_rolling_mean_5yr", value: 0.16 },
  { label: "area_harvested_growth", value: 0.07 },
  { label: "yield_volatility_5yr", value: -0.09 },
  { label: "year_trend", value: 0.05 },
];

export function DriversCard() {
  return (
    <article className="panel drivers-card">
      <div className="panel-heading">
        <div>
          <h2>What is driving this forecast?</h2>
          <p>Contribution to P50 yield · tonnes/Ha</p>
        </div>
        <span className="eyebrow">SHAP</span>
      </div>
      <div className="driver-list">
        {drivers.map((driver) => (
          <div className="driver-row" key={driver.label}>
            <code>{driver.label}</code>
            <div className="driver-track">
              <span
                className={driver.value < 0 ? "negative" : ""}
                style={{ width: `${Math.abs(driver.value) / 0.24 * 100}%` }}
              />
            </div>
            <strong className={driver.value < 0 ? "negative-text" : ""}>
              {driver.value > 0 ? "+" : ""}{driver.value.toFixed(2)}
            </strong>
          </div>
        ))}
      </div>
      <div className="insight-callout">Recent yields support growth; short-term volatility tempers the outlook.</div>
      <p className="fine-print">Model attribution is associative, not causal.</p>
    </article>
  );
}