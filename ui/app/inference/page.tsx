"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ModelSummary, WhatIfProb } from "@/lib/api";
import { Button, Card, Field, Input, PageHeader, Select, Tag } from "@/components/Card";
import { ModelPicker } from "@/components/ModelPicker";
import { EvidenceEditor } from "@/components/EvidenceEditor";

export default function InferencePage() {
  const [modelName, setModelName] = useState("");
  const [variables, setVariables] = useState<string[]>([]);
  const [target,    setTarget]    = useState("");
  const [evidence,  setEvidence]  = useState<Record<string, string>>({});
  const [iters,     setIters]     = useState(800);
  const [burn,      setBurn]      = useState(200);
  const [busy,      setBusy]      = useState(false);
  const [probs,     setProbs]     = useState<WhatIfProb[]>([]);

  useEffect(() => {
    if (!modelName) return;
    api.inspect(modelName).then((r) => setVariables(r.node_list)).catch((e) => toast.error(String(e)));
  }, [modelName]);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!modelName || !target) return toast.error("Pick a model and target");
    setBusy(true);
    setProbs([]);
    try {
      const r = await api.whatif(modelName, target, evidence, undefined, iters, burn);
      setProbs(r.probs.sort((a, b) => b.P - a.P));
      toast.success(`Computed ${r.probs.length} probabilities`);
    } catch (err) { toast.error(String(err)); }
    finally { setBusy(false); }
  }

  const maxP = probs.length ? Math.max(...probs.map((p) => p.P)) : 0;

  return (
    <>
      <PageHeader
        title="Conditional inference"
        subtitle="P(target = v | evidence) via Gibbs sampling over the Markov blanket. Condition on any subset of variables and observe the posterior distribution over the target."
      />

      <form onSubmit={run} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <div className="space-y-4">
            <Field label="Model">
              <ModelPicker
                value={modelName}
                onChange={(name: string, _m: ModelSummary) => { setModelName(name); setTarget(""); setEvidence({}); }}
              />
            </Field>
            <Field label="Target variable">
              <Select value={target} onChange={(e) => setTarget(e.target.value)} disabled={!variables.length}>
                <option value="">choose…</option>
                {variables.map((v) => <option key={v} value={v}>{v}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Gibbs iterations">
                <Input type="number" min={100} max={10000} step={100} value={iters} onChange={(e) => setIters(+e.target.value)} />
              </Field>
              <Field label="Burn-in">
                <Input type="number" min={0} max={5000} step={100} value={burn} onChange={(e) => setBurn(+e.target.value)} />
              </Field>
            </div>
            <Button type="submit" disabled={busy || !modelName || !target}>
              {busy ? "Running Gibbs…" : "Compute P(target | evidence)"}
            </Button>
          </div>
        </Card>

        <Card>
          <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">Evidence</div>
          {modelName ? (
            <EvidenceEditor
              modelName={modelName}
              variables={variables.filter((v) => v !== target)}
              value={evidence}
              onChange={setEvidence}
            />
          ) : (
            <div className="text-sm text-[var(--color-muted)]">Pick a model first.</div>
          )}
        </Card>
      </form>

      {probs.length > 0 && (
        <Card className="mt-4">
          <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">
            P({target} = v | evidence)
          </div>
          <div className="space-y-2">
            {probs.map((row) => (
              <div key={row.value} className="flex items-center gap-3">
                <Tag tone="accent">{row.value}</Tag>
                <div className="flex-1 h-7 bg-[var(--color-panel-2)] rounded overflow-hidden relative">
                  <div
                    className="h-full bg-[var(--color-accent)] transition-all"
                    style={{ width: maxP ? `${(row.P / maxP) * 100}%` : "0%" }}
                  />
                  <span className="absolute inset-0 flex items-center px-2 text-xs font-mono mix-blend-difference text-white">
                    {(row.P * 100).toFixed(2)}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          {Object.keys(evidence).length > 0 && (
            <div className="mt-4 pt-4 border-t border-[var(--color-border)]">
              <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-2">Evidence used</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(evidence).map(([k, v]) => (
                  <Tag key={k} tone="default">{k} = {v}</Tag>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
