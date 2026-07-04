"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Upload,
  Sparkles,
  Calculator,
  GitCompare,
  Grid3x3,
  Table2,
} from "lucide-react";
import clsx from "clsx";

const nav = [
  { href: "/",          label: "Models",         icon: LayoutGrid },
  { href: "/upload",    label: "Upload & train",  icon: Upload },
  { href: "/sample",    label: "Sample",          icon: Sparkles },
  { href: "/inference", label: "Inference",       icon: Calculator },
  { href: "/cpt",       label: "CPT inspector",   icon: Table2 },
  { href: "/compare",   label: "Compare",         icon: GitCompare },
  { href: "/mi",        label: "MI heatmap",      icon: Grid3x3 },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="w-52 shrink-0 border-r border-[var(--color-border)] bg-[var(--color-panel)] flex flex-col h-screen">
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors",
                active
                  ? "bg-[var(--color-panel-2)] text-[var(--color-accent)] font-medium"
                  : "text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-panel-2)]"
              )}
            >
              <Icon size={15} strokeWidth={active ? 2 : 1.5} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="px-4 py-3 border-t border-[var(--color-border)]">
        <div className="text-xs text-[var(--color-muted)]">API · :8000 · UI · :3000</div>
      </div>
    </aside>
  );
}
