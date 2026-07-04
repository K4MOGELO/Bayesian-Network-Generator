"use client";
import { useEffect, useState, use } from "react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { api, ModelSummary, InspectResponse, HistoryEntry, proxiedDagUrl } from "@/lib/api";
import { Card, PageHeader, Tag, Button } from "@/components/Card";

export default function ModelDetailPage({ params }: { params: Promise<{ name: string }> }) {
  const { name: rawName } = use(params);
  const name = decodeURIComponent(rawName);

  const [model,   setModel]   = useState<ModelSummary | null>(null);
  const [inspect, setInspect] = useState<InspectResponse | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [err,     setErr]     = useState<string | null>(null);

  useEffect(() => {
    api.listModels().then((r) => setModel(r.models.find((x) => x.name === name) ?? null));
    api.inspect(name).then(setInspect).catch((e) => setErr(String(e)));
    api.history(name).then((h) => setHistory(h.history)).catch(() => {});
  }, [name]);

  const t = model?.train;

  return (
    <>
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-[var(--color-muted)] hover:text-[var(--color-fg)] mb-4">
        <ArrowLeft size={14} /> back to models
      </Link>

      <PageHeader
        title={name}
        subtitle={model?.updated_at ? `Last trained ${new Date(model.updated_at).toLocaleString()}` : undefined}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">DAG</div>
          {inspect ? (
            <div className="rounded-md bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={proxiedDagUrl(name)} alt={`${name} DAG`} className="w-full h-auto" />
            </div>
          ) : err ? (
            <div className="text-sm text-[var(--color-bad)]">{err}</div>
          ) : (
            <div className="text-sm text-[var(--color-muted)] py-8 text-center">Loading DAG…</div>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">Training</div>
            <dl className="text-sm space-y-2">
              <Row label="BIC"         value={t?.bic?.toFixed(2)} />
              <Row label="max parents" value={t?.max_parents} />
              <Row label="max iters"   value={t?.max_iters} />
              <Row label="rows"        value={t?.n_rows} />
              <Row label="columns"     value={t?.n_cols} />
              <Row label="seed"        value={t?.seed ?? "—"} />
            </dl>
          </Card>

          <Card>
            <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">Graph</div>
            <dl className="text-sm space-y-2">
              <Row label="nodes"    value={inspect?.nodes} />
              <Row label="edges"    value={inspect?.edges} />
              <Row label="isolated" value={inspect?.isolated.length} />
            </dl>
          </Card>

          <div className="flex flex-col gap-2">
            <Link href={`/inference?model=${encodeURIComponent(name)}`}>
              <Button variant="ghost" className="w-full justify-center">Run inference →</Button>
            </Link>
            <Link href={`/cpt?model=${encodeURIComponent(name)}`}>
              <Button variant="ghost" className="w-full justify-center">Inspect CPTs →</Button>
            </Link>
          </div>
        </div>
      </div>

      <Card className="mt-4">
        <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">
          Parent structure (variable ← parents)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 text-sm font-mono">
          {inspect?.node_list.map((v) => (
            <div key={v} className="flex items-baseline gap-2 py-1.5 border-b border-[var(--color-border)]">
              <span className="text-[var(--color-accent-2)] min-w-[120px]">{v}</span>
              <span className="text-[var(--color-muted)]">
                {inspect.parents[v]?.length
                  ? "← " + inspect.parents[v].join(", ")
                  : <em className="not-italic opacity-50">root</em>}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {history.length > 0 && (
        <Card className="mt-4">
          <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">Training history</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-[var(--color-muted)]">
                <tr>
                  <th className="py-2">When</th>
                  <th>BIC</th>
                  <th>max-parents</th>
                  <th>iters</th>
                  <th>rows</th>
                  <th>cols</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={i} className="border-t border-[var(--color-border)]">
                    <td className="py-2 font-mono">{new Date(h.when).toLocaleString()}</td>
                    <td className="font-mono">{h.bic.toFixed(2)}</td>
                    <td>{h.max_parents}</td>
                    <td>{h.max_iters}</td>
                    <td>{h.n_rows}</td>
                    <td>{h.n_cols}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {t?.keep_cols && t.keep_cols.length > 0 && (
        <Card className="mt-4">
          <div className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-3">
            Columns ({t.keep_cols.length})
          </div>
          <div className="flex flex-wrap gap-1">
            {t.keep_cols.map((c) => <Tag key={c}>{c}</Tag>)}
          </div>
        </Card>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between">
      <dt className="text-[var(--color-muted)]">{label}</dt>
      <dd className="font-mono">{value ?? "—"}</dd>
    </div>
  );
}
