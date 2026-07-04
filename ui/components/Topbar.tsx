"use client";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { api, ModelSummary } from "@/lib/api";
import { useActiveModel } from "@/lib/model-context";

export function Topbar() {
  const { active, setActive } = useActiveModel();
  const [models, setModels] = useState<ModelSummary[]>([]);

  useEffect(() => {
    api.listModels()
      .then((r) => {
        setModels(r.models);
        if (!active && r.models.length > 0) setActive(r.models[0]);
      })
      .catch(() => {});
  }, []);

  return (
    <header className="h-12 border-b border-[var(--color-border)] bg-[var(--color-panel)] flex items-center justify-between px-6 shrink-0">
      <span className="text-sm font-medium text-[var(--color-fg)]">BN Generator</span>

      <div className="flex items-center gap-3">
        {models.length > 0 ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--color-muted)]">Active model</span>
            <div className="relative">
              <select
                value={active?.name ?? ""}
                onChange={(e) => {
                  const m = models.find((x) => x.name === e.target.value);
                  if (m) setActive(m);
                }}
                className="appearance-none pl-3 pr-8 py-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] text-sm text-[var(--color-fg)] focus:outline-none focus:border-[var(--color-accent)] transition-colors"
              >
                {models.map((m) => (
                  <option key={m.name} value={m.name}>{m.name}</option>
                ))}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none" />
            </div>
            {active?.train?.bic !== undefined && (
              <span className="text-xs text-[var(--color-muted)] tabular-nums">
                BIC {active.train.bic.toFixed(1)}
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-[var(--color-muted)]">No models — upload data and train one</span>
        )}
      </div>
    </header>
  );
}
