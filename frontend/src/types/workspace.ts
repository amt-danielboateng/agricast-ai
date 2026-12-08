export type WorkspacePage = "forecast" | "compare" | "history" | "methodology";

export interface Metric {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  badge?: string;
  tone?: "green" | "blue" | "orange" | "slate";
}
