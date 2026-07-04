"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { api, ModelSummary } from "@/lib/api";
import { Button, Card, Field, Input, PageHeader, Tag } from "@/components/Card";
import { ModelPicker } from "@/components/ModelPicker";

export default function SamplePage() {
  const [modelName, setModelName] = useState("");
  const [modelPath, setModelPath] = useState("");
  const [n,         setN]         = useState(100);
  const [seed,      setSeed]      = useState("");
  const [busy,      setBusy]      = useState(false);
  const [result,    setResult]    = useState<{ csv: string; rows: number } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!modelPath) return toast.error("Pick a model");
    setBusy(true);
    try {
      const r = await api.sample(modelPath, n, modelName || undefined, seed ? +seed : undefined);
      setResult(r);
      toast.success(`Generated ${r.rows} synthetic rows`);
    } catch (err) { toast.error(String(err)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader
        title="Sample synthetic data"
        subtitle="Each variable is drawn from P(X | Pa(X)) in topological order of the DAG. Synthetic cohorts preserve the marginal and conditional distributions learned from the original data."
      />

      <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <div className="space-y-4">
            <Field label="Model">
              <ModelPicker
                value={modelName}
                onChange={(name: string, m: ModelSummary) => { setModelName(name); setModelPath(m.paths.model); }}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Rows to generate">
                <Input type="number" min={1} max={100000} value={n} onChange={(e) => setN(+e.target.value)} />
              </Field>
              <Field label="Seed" hint="for reproducibility">
                <Input value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="optional" />
              </Field>
            </div>
            <Button type="submit" disabled={busy || !modelPath}>
              {busy ? "Sampling…" : "Generate"}
            </Button>
          </div>
        </Card>

        <Card>
          <div className="text-sm font-medium text-[var(--color-fg)] mb-3">Ancestral sampling</div>
          <ol className="text-sm text-[var(--color-muted)] space-y-2 list-decimal list-inside">
            <li>Compute TopologicalSort(BN)</li>
            <li>For each X in topological order:</li>
            <li className="ml-4">Sample x ~ P(X | Parents(X)) from CPT</li>
            <li>Append to synthetic row s</li>
            <li>Return s</li>
          </ol>
          <div className="mt-4 text-xs text-[var(--color-muted)]">
            For conditional generation (fixed evidence), use the <strong>Inference</strong> page which runs Gibbs sampling instead.
          </div>
        </Card>
      </form>

      {result && (
        <Card className="mt-4">
          <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">Result</div>
          <div className="flex gap-2 items-center mb-3">
            <Tag tone="good">{result.rows} rows generated</Tag>
            <span className="font-mono text-sm text-[var(--color-muted)]">{result.csv}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--color-muted)] mb-4">
            <Download size={12} />
            File saved on the server. Use the path in the <strong>Compare</strong> page to evaluate distributional quality.
          </div>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                const path = result.csv;
                navigator.clipboard.writeText(path);
                toast.success("Path copied to clipboard");
              }}
            >
              Copy path
            </Button>
          </div>
        </Card>
      )}
    </>
  );
}
