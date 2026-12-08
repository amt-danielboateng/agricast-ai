"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ChartNoAxesCombined,
  History,
  SlidersHorizontal,
} from "lucide-react";
import type { WorkspacePage } from "@/types/workspace";

const links: {
  href: string;
  page: WorkspacePage;
  label: string;
  icon: typeof ChartNoAxesCombined;
}[] = [
  { href: "/", page: "forecast", label: "Forecasting Studio", icon: ChartNoAxesCombined },
  { href: "/compare", page: "compare", label: "Regional & Crop Comparison", icon: SlidersHorizontal },
  { href: "/history", page: "history", label: "Historical Data Explorer", icon: History },
  { href: "/methodology", page: "methodology", label: "Model Backtest & Methodology", icon: BarChart3 },
];

export function SidebarNav({ activePage }: { activePage: WorkspacePage }) {
  const pathname = usePathname();

  return (
    <>
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="AgriCast AI home">
          <span className="brand-mark">A</span>
          <span>AgriCast AI</span>
        </Link>
        <p className="sidebar-caption">Crop forecast engine</p>
        <span className="model-chip">LightGBM Quantile v1.0</span>

        <nav className="sidebar-nav" aria-label="Workspace">
          {links.map(({ href, page, label, icon: Icon }) => (
            <Link
              key={page}
              href={href}
              className={`nav-link ${activePage === page || pathname === href ? "active" : ""}`}
              aria-current={activePage === page ? "page" : undefined}
            >
              <Icon size={16} strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="workspace-pill"><span className="status-dot" /> Research workspace</span>
          <small>FAOSTAT longitudinal panel<br />1961–present · Annual series</small>
          <Link href="/methodology" className="footer-link">Methodology &amp; data notes <span>↗</span></Link>
        </div>
      </aside>

      <nav className="mobile-nav" aria-label="Workspace">
        {links.map(({ href, page, icon: Icon }) => (
          <Link
            key={page}
            href={href}
            className={`mobile-nav-link ${activePage === page ? "active" : ""}`}
            aria-current={activePage === page ? "page" : undefined}
          >
            <Icon size={17} strokeWidth={1.8} />
            <span>{page === "forecast" ? "Studio" : page === "methodology" ? "Models" : page === "history" ? "History" : "Compare"}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}