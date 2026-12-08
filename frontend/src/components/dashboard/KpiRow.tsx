import type { Metric } from "@/types/workspace";

export function KpiRow({ metrics }: { metrics: Metric[] }) {
  return (
    <section className="metric-grid" aria-label="Summary metrics">
      {metrics.map((metric) => (
        <article className="metric-card panel" key={metric.label}>
          <p className="metric-label">{metric.label}</p>
          <p className={`metric-value tone-${metric.tone ?? "slate"}`}>
            {metric.value}
            {metric.unit && <span>{metric.unit}</span>}
          </p>
          {metric.badge && <span className="metric-badge">{metric.badge}</span>}
          {metric.note && <p className="metric-note">{metric.note}</p>}
        </article>
      ))}
    </section>
  );
}