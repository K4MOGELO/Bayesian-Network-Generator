"use client";
import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Input, Select } from "./Card";

type Row = { var: string; val: string; values: string[] };

export function EvidenceEditor({
  modelName,
  variables,
  value,
  onChange,
}: {
  modelName: string;
  variables: string[];
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    const entries = Object.entries(value);
    if (entries.length === 0) { setRows([]); return; }
    Promise.all(
      entries.map(async ([v, val]) => ({
        var: v,
        val,
        values: (await api.values(modelName, v).catch(() => ({ values: [] as string[] }))).values,
      }))
    ).then(setRows);
  }, [modelName]);

  function commit(next: Row[]) {
    setRows(next);
    onChange(Object.fromEntries(next.filter((r) => r.var && r.val).map((r) => [r.var, r.val])));
  }

  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2 items-center">
          <Select
            value={r.var}
            onChange={async (e) => {
              const v = e.target.value;
              const vals = v
                ? (await api.values(modelName, v).catch(() => ({ values: [] as string[] }))).values
                : [];
              const next = [...rows];
              next[i] = { ...r, var: v, val: "", values: vals };
              commit(next);
            }}
            className="flex-1"
          >
            <option value="">variable…</option>
            {variables.map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
          <Select
            value={r.val}
            onChange={(e) => { const next = [...rows]; next[i] = { ...r, val: e.target.value }; commit(next); }}
            className="flex-1"
            disabled={!r.var}
          >
            <option value="">value…</option>
            {r.values.map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
          <Input
            placeholder="custom"
            value={r.val}
            onChange={(e) => { const next = [...rows]; next[i] = { ...r, val: e.target.value }; commit(next); }}
            className="w-28"
          />
          <button
            type="button"
            onClick={() => commit(rows.filter((_, j) => j !== i))}
            className="p-2 text-[var(--color-muted)] hover:text-[var(--color-bad)]"
            aria-label="Remove"
          >
            <X size={16} />
          </button>
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        onClick={() => commit([...rows, { var: "", val: "", values: [] }])}
      >
        <Plus size={14} /> add evidence
      </Button>
    </div>
  );
}
