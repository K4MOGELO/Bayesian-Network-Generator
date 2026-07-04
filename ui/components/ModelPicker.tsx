"use client";
import { useEffect, useState } from "react";
import { api, ModelSummary } from "@/lib/api";
import { useActiveModel } from "@/lib/model-context";
import { Select } from "./Card";

export function ModelPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (name: string, model: ModelSummary) => void;
}) {
  const [models, setModels] = useState<ModelSummary[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const { active, setActive } = useActiveModel();

  useEffect(() => {
    api.listModels().then((r) => setModels(r.models)).catch((e) => setErr(String(e)));
  }, []);

  useEffect(() => {
    if (!value && active && models.find((m) => m.name === active.name)) {
      onChange(active.name, active);
    }
  }, [active, models]);

  if (err) return <div className="text-sm text-[var(--color-bad)]">Failed to load models: {err}</div>;

  return (
    <Select
      value={value}
      onChange={(e) => {
        const next = e.target.value;
        const m = models.find((x) => x.name === next);
        if (m) { onChange(next, m); setActive(m); }
      }}
    >
      <option value="">Select a model…</option>
      {models.map((m) => (
        <option key={m.name} value={m.name}>
          {m.name}{m.train?.bic !== undefined ? ` (BIC ${m.train.bic.toFixed(0)})` : ""}
        </option>
      ))}
    </Select>
  );
}
