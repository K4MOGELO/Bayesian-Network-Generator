"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ModelSummary } from "@/lib/api";
import { Button, Card, Field, Input, PageHeader } from "@/components/Card";
import { ModelPicker } from "@/components/ModelPicker";

export default function MIPage() {
  const [modelName, setModelName] = useState("");
  const [available, setAvailable] = useState<string[]>([]);
  const [selected,  setSelected]  = useState<string[]>([]);
  const [rowCap,    setRowCap]    = useState(5000);
  const [busy,      setBusy]      = useState(false);
  const [result,    setResult]    = useState<{ cols: string[]; matrix: number[][]; vmax: number } | null>(null);

  useEffect(() => {
    if (!modelName) return;
    api.inspect(modelName).then((r) => {
      setAvailable(r.node_list);
      setSelected(r.node_list.slice(0, 12));
    });
  }, [modelName]);

  async function run() {
    if (!modelName || selected.length < 2) return toast.error("Pick at least 2 columns");
    setBusy(true);
    try {
      const r = await api.mi(modelName, selected, rowCap);
      setResult(r);
    } catch (err) { toast.error(String(err)); }
    finally { setBusy(false); }
  }

  function toggleCol(c: string) {
    setSelected((s) => s.includes(c) ? s.filter((x) => x !== c) : [...s, c]);
  }

  function cellBg(v: number, vmax: number) {
    if (vmax === 0) return "#f9fafb";
    const t = Math.min(1, v / vmax);
    const r = Math.round(255 + (37  - 255) * t);
    const g = Math.round(255 + (99  - 255) * t);
    const b = Math.round(255 + (235 - 255) * t);
    return `rgb(${r},${g},${b})`;
  }

  return (
    <>
      <PageHeader
        title="Mutual information heatmap"
        subtitle="Pairwise MI (nats) between selected variables. High MI ↔ strong statistical dependence captured by the BN's structure."
      />

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
        <div className="space-y-4">
          <Card>
            <div className="space-y-4">
              <Field label="Model">
                <ModelPicker value={modelName} onChange={(name: string, _m: ModelSummary) => setModelName(name)} />
              </Field>
              <Field label="Row cap" hint="sub-sample for speed">
                <Input type="number" min={100} max={50000} step={500} value={rowCap} onChange={(e) => setRowCap(+e.target.value)} />
              </Field>
              <Button onClick={run} disabled={busy || selected.length < 2} className="w-full justify-center">
                {busy ? "Computing…" : "Compute MI"}
              </Button>
            </div>
          </Card>

          <Card>
            <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-2">
              Variables ({selected.length}/{available.length})
            </div>
            <div className="flex flex-wrap gap-1 max-h-72 overflow-y-auto">
              {available.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleCol(c)}
                  className={`px-2 py-0.5 text-xs rounded font-mono transition-colors ${
                    selected.includes(c)
                      ? "bg-[var(--color-accent)] text-white"
                      : "bg-[var(--color-panel-2)] text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            {available.length > 0 && (
              <div className="flex gap-2 mt-3">
                <button onClick={() => setSelected(available)} className="text-xs text-[var(--color-muted)] hover:text-[var(--color-fg)]">all</button>
                <button onClick={() => setSelected([])} className="text-xs text-[var(--color-muted)] hover:text-[var(--color-fg)]">none</button>
              </div>
            )}
          </Card>
        </div>

        <Card>
          {result ? (
            <div>
              <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">
                vmax = {result.vmax.toFixed(4)} nats
              </div>
              <div className="overflow-x-auto">
                <table className="text-xs font-mono border-collapse">
                  <thead>
                    <tr>
                      <th className="w-6" />
                      {result.cols.map((c) => (
                        <th
                          key={c}
                          className="px-1 pb-2 text-[var(--color-muted)] font-normal"
                          style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", height: "80px" }}
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.matrix.map((row, i) => (
                      <tr key={i}>
                        <th className="pr-2 text-right text-[var(--color-muted)] font-normal whitespace-nowrap">
                          {result.cols[i]}
                        </th>
                        {row.map((v, j) => (
                          <td
                            key={j}
                            className="w-9 h-9 text-center border border-[var(--color-bg)]"
                            style={{
                              background: cellBg(v, result.vmax),
                              color: result.vmax > 0 && v / result.vmax > 0.5 ? "#fff" : "#374151",
                            }}
                            title={`${result.cols[i]} × ${result.cols[j]} = ${v.toFixed(4)} nats`}
                          >
                            {i !== j && v > 0 ? v.toFixed(2) : ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="text-sm text-[var(--color-muted)] py-12 text-center">
              Pick a model and variables, then compute.
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
