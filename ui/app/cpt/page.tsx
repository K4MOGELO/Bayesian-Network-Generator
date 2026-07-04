"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ModelSummary, CptJsonResponse } from "@/lib/api";
import { Button, Card, Field, PageHeader, Select, Tag } from "@/components/Card";
import { ModelPicker } from "@/components/ModelPicker";

export default function CptPage() {
  const [modelName, setModelName] = useState("");
  const [modelPath, setModelPath] = useState("");
  const [variables, setVariables] = useState<string[]>([]);
  const [varName,   setVarName]   = useState("");
  const [maxRows,   setMaxRows]   = useState(30);
  const [busy,      setBusy]      = useState(false);
  const [cpt,       setCpt]       = useState<CptJsonResponse | null>(null);

  useEffect(() => {
    if (!modelName) return;
    api.inspect(modelName).then((r) => setVariables(r.node_list)).catch(() => {});
  }, [modelName]);

  async function load() {
    if (!modelPath || !varName) return toast.error("Pick a model and variable");
    setBusy(true);
    setCpt(null);
    try {
      const r = await api.cptJson(modelPath, varName, maxRows);
      setCpt(r);
    } catch (err) { toast.error(String(err)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader
        title="CPT inspector"
        subtitle="Examine the conditional probability table for any variable in the model. CPTs encode P(X | Pa(X)) with Laplace smoothing (α=1)."
      />

      <Card className="mb-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <Field label="Model">
            <ModelPicker
              value={modelName}
              onChange={(name: string, m: ModelSummary) => {
                setModelName(name);
                setModelPath(m.paths.model);
                setVarName("");
                setCpt(null);
              }}
            />
          </Field>
          <Field label="Variable">
            <Select value={varName} onChange={(e) => { setVarName(e.target.value); setCpt(null); }} disabled={!variables.length}>
              <option value="">choose…</option>
              {variables.map((v) => <option key={v} value={v}>{v}</option>)}
            </Select>
          </Field>
          <div className="flex gap-2 items-end">
            <Field label="Max rows">
              <input
                type="number"
                min={5}
                max={200}
                value={maxRows}
                onChange={(e) => setMaxRows(+e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-[var(--color-bg)] border border-[var(--color-border)] text-sm text-[var(--color-fg)] focus:outline-none focus:border-[var(--color-accent)]"
              />
            </Field>
            <Button onClick={load} disabled={busy || !modelPath || !varName}>
              {busy ? "Loading…" : "Load CPT"}
            </Button>
          </div>
        </div>
      </Card>

      {cpt && "columns" in cpt && (
        <Card>
          <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">
            CPT — {varName}
            {cpt.columns.includes("p") && (
              <span className="ml-2 text-[var(--color-accent-2)]">
                {cpt.rows.length} parent configurations shown
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="text-sm w-full">
              <thead>
                <tr>
                  {cpt.columns.map((col) => (
                    <th
                      key={col}
                      className="text-left py-2 px-3 text-xs uppercase tracking-wider text-[var(--color-muted)] border-b border-[var(--color-border)]"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cpt.rows.map((row, i) => {
                  const pIdx = cpt.columns.indexOf("p");
                  const pVal = pIdx >= 0 ? parseFloat(row[pIdx]) : null;
                  return (
                    <tr key={i} className="border-b border-[var(--color-border)] hover:bg-[var(--color-panel-2)]">
                      {row.map((cell, j) => {
                        const colName = cpt.columns[j];
                        const isProb = colName === "p";
                        const isCount = colName === "n";
                        return (
                          <td key={j} className="py-2 px-3 font-mono">
                            {isProb && pVal !== null ? (
                              <div className="flex items-center gap-2">
                                <div className="w-20 h-1.5 bg-[var(--color-panel-2)] rounded overflow-hidden">
                                  <div
                                    className="h-full bg-[var(--color-accent)]"
                                    style={{ width: `${Math.min(1, pVal) * 100}%` }}
                                  />
                                </div>
                                <span className="text-[var(--color-accent-2)]">{parseFloat(cell).toFixed(4)}</span>
                              </div>
                            ) : isCount ? (
                              <span className="text-[var(--color-muted)]">{cell}</span>
                            ) : (
                              <Tag tone="default">{cell}</Tag>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {cpt && "text" in cpt && (
        <Card>
          <pre className="text-xs font-mono text-[var(--color-fg)] whitespace-pre overflow-x-auto">{cpt.text}</pre>
        </Card>
      )}
    </>
  );
}
