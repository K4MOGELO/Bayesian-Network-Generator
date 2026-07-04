"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertCircle } from "lucide-react";
import { api, ModelSummary } from "@/lib/api";
import { Card, PageHeader, Tag, Button } from "@/components/Card";

export default function ModelsPage() {
  const [models, setModels] = useState<ModelSummary[] | null>(null);
  const [err,    setErr]    = useState<string | null>(null);
  const [health, setHealth] = useState<{ ok: boolean; time: string } | null>(null);

  useEffect(() => {
    api.listModels().then((r) => setModels(r.models)).catch((e) => setErr(String(e)));
    api.health().then(setHealth).catch(() => {});
  }, []);

  return (
    <>
      <PageHeader
        title="Models"
        subtitle="Trained Bayesian networks. Select one from the dropdown above to use it across inference, CPT, sampling, and compare."
        badge={
          health ? (
            <div className="flex items-center gap-1.5 text-xs text-[var(--color-good)] border border-[var(--color-good)]/30 rounded px-2 py-1">
              <Activity size={11} /> API online
            </div>
          ) : null
        }
      />

      {err && (
        <Card className="border-[var(--color-bad)] mb-6">
          <div className="flex items-start gap-2 text-[var(--color-bad)]">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-medium">Cannot reach the API server.</div>
              <div className="text-sm text-[var(--color-muted)] mt-1">{err}</div>
              <div className="text-sm text-[var(--color-muted)] mt-2">
                Start it:{" "}
                <code className="bg-[var(--color-bg)] px-1.5 py-0.5 rounded font-mono text-xs">
                  uvicorn server.main:APP --port 8000 --reload
                </code>
              </div>
            </div>
          </div>
        </Card>
      )}

      {models === null && !err && (
        <div className="text-sm text-[var(--color-muted)]">Loading…</div>
      )}

      {models && models.length === 0 && (
        <Card>
          <div className="text-center py-10">
            <div className="text-base font-medium mb-1">No models yet</div>
            <p className="text-sm text-[var(--color-muted)] mb-5">
              Upload a CSV, preprocess it, then train a Bayesian network.
            </p>
            <Link href="/upload"><Button>Get started →</Button></Link>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {models?.map((m) => (
          <Link key={m.name} href={`/models/${encodeURIComponent(m.name)}`}>
            <Card className="hover:border-[var(--color-accent)] cursor-pointer transition-colors h-full">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="text-base font-semibold">{m.name}</div>
                  <div className="text-xs text-[var(--color-muted)] mt-0.5">
                    {m.updated_at ? new Date(m.updated_at).toLocaleString() : "—"}
                  </div>
                </div>
                {m.train?.bic !== undefined && (
                  <Tag tone="accent">BIC {m.train.bic.toFixed(1)}</Tag>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {m.train?.n_rows      !== undefined && <Tag>{m.train.n_rows} rows</Tag>}
                {m.train?.n_cols      !== undefined && <Tag>{m.train.n_cols} cols</Tag>}
                {m.train?.max_parents !== undefined && <Tag>max-parents {m.train.max_parents}</Tag>}
                {m.train?.max_iters   !== undefined && <Tag>iters {m.train.max_iters}</Tag>}
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {models && models.length > 0 && (
        <div className="mt-4 flex gap-2 flex-wrap">
          <Link href="/upload"><Button variant="ghost">Train another model →</Button></Link>
          <Link href="/inference"><Button variant="ghost">Run inference →</Button></Link>
        </div>
      )}
    </>
  );
}
