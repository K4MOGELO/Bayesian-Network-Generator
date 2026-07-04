"use client";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Card, Field, Input, PageHeader, Tag } from "@/components/Card";

type Row = { col: string; kl: number; chi2: { stat: number; p: number } };

export default function ComparePage() {
  const [real,    setReal]    = useState("");
  const [synth,   setSynth]   = useState("");
  const [cols,    setCols]    = useState("");
  const [busy,    setBusy]    = useState(false);
  const [metrics, setMetrics] = useState<Row[]>([]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!real || !synth) return toast.error("Provide both CSV paths");
    setBusy(true);
    try {
      const r = await api.compare(real, synth, cols || undefined);
      setMetrics(r.metrics.sort((a, b) => b.kl - a.kl));
      toast.success(`Compared ${r.metrics.length} columns`);
    } catch (err) { toast.error(String(err)); }
    finally { setBusy(false); }
  }

  const passCount = metrics.filter((r) => r.chi2.p > 0.05).length;
  const jsdApprox = metrics.length
    ? metrics.reduce((s, r) => s + r.kl, 0) / metrics.length / 2
    : null;

  return (
    <>
      <PageHeader
        title="Compare real vs synthetic"
        subtitle="Per-column KL divergence and chi-squared goodness-of-fit between the real training data and generated synthetic samples."
      />

      <form onSubmit={onSubmit}>
        <Card>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Real CSV path">
              <Input value={real} onChange={(e) => setReal(e.target.value)} placeholder="models/A1B1/data.csv" />
            </Field>
            <Field label="Synthetic CSV path">
              <Input value={synth} onChange={(e) => setSynth(e.target.value)} placeholder="models/A1B1/samples/synth_….csv" />
            </Field>
          </div>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <Field label="Columns" hint="comma-separated; blank = intersection">
              <Input value={cols} onChange={(e) => setCols(e.target.value)} placeholder="col1,col2,col3" />
            </Field>
            <div>
              <Button type="submit" disabled={busy}>{busy ? "Comparing…" : "Run compare"}</Button>
            </div>
          </div>
        </Card>
      </form>

      {metrics.length > 0 && (
        <>
          {/* Summary stats */}
          <div className="mt-4 grid grid-cols-3 gap-4">
            <Card>
              <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-1">Chi-sq pass rate</div>
              <div className="text-2xl font-semibold font-mono">
                {passCount}/{metrics.length}
              </div>
              <div className="text-xs text-[var(--color-muted)]">p &gt; 0.05</div>
            </Card>
            <Card>
              <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-1">Avg KL (nats)</div>
              <div className="text-2xl font-semibold font-mono">
                {(metrics.reduce((s, r) => s + r.kl, 0) / metrics.length).toFixed(4)}
              </div>
            </Card>
            <Card>
              <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-1">JSD (approx)</div>
              <div className={`text-2xl font-semibold font-mono ${jsdApprox !== null && jsdApprox < 0.05 ? "text-[var(--color-good)]" : "text-[var(--color-warn)]"}`}>
                {jsdApprox !== null ? jsdApprox.toFixed(4) : "—"}
              </div>
              <div className="text-xs text-[var(--color-muted)]">target: &lt; 0.05</div>
            </Card>
          </div>

          <Card className="mt-4">
            <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">
              {metrics.length} columns — sorted by KL (highest first)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-[var(--color-muted)]">
                  <tr>
                    <th className="py-2 pr-4">Column</th>
                    <th className="pr-4">KL divergence</th>
                    <th className="pr-4">χ² stat</th>
                    <th className="pr-4">p-value</th>
                    <th>Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map((r) => (
                    <tr key={r.col} className="border-t border-[var(--color-border)]">
                      <td className="py-2 pr-4 font-mono text-[var(--color-accent-2)]">{r.col}</td>
                      <td className="pr-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-[var(--color-panel-2)] rounded overflow-hidden">
                            <div
                              className="h-full bg-[var(--color-accent)]"
                              style={{ width: `${Math.min(1, r.kl / (metrics[0].kl || 1)) * 100}%` }}
                            />
                          </div>
                          <span className="font-mono">{r.kl.toFixed(4)}</span>
                        </div>
                      </td>
                      <td className="pr-4 font-mono">{r.chi2.stat.toFixed(2)}</td>
                      <td className="pr-4 font-mono">{r.chi2.p.toExponential(2)}</td>
                      <td>
                        {r.chi2.p > 0.05
                          ? <Tag tone="good">match</Tag>
                          : <Tag tone="bad">divergent</Tag>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
