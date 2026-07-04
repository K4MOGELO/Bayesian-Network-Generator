"use client";
import { useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { CheckCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useActiveModel } from "@/lib/model-context";
import { Button, Card, Field, Input, PageHeader, Tag, Textarea } from "@/components/Card";

type Mode = "auto" | "student";

const PRESETS = [
  { label: "A1B1", maxParents: 2, iters: 200, note: "max 2 parents · 200 iters" },
  { label: "A2B1", maxParents: 2, iters: 200, note: "4 bins · max 2 parents" },
  { label: "A2B2", maxParents: 3, iters: 200, note: "max 3 parents · 200 iters" },
  { label: "A2B4", maxParents: 3, iters: 500, note: "max 3 parents · 500 iters" },
];

export default function UploadTrainPage() {
  const { setActive } = useActiveModel();

  const [mode,       setMode]       = useState<Mode>("student");
  const [file,       setFile]       = useState<File | null>(null);
  const [csvPath,    setCsvPath]    = useState("");
  const [bins,       setBins]       = useState(3);
  const [rareCutoff, setRareCutoff] = useState(0.01);
  const [sMat,       setSMat]       = useState("data/student-mat.csv");
  const [sPor,       setSPor]       = useState("data/student-por.csv");
  const [prepBusy,   setPrepBusy]   = useState(false);
  const [prepDone,   setPrepDone]   = useState<{ csv: string; model_dir: string } | null>(null);

  const [modelName,  setModelName]  = useState("");
  const [maxParents, setMaxParents] = useState(2);
  const [maxIters,   setMaxIters]   = useState(200);
  const [whitelist,  setWhitelist]  = useState("");
  const [blacklist,  setBlacklist]  = useState("");
  const [rowCap,     setRowCap]     = useState("");
  const [seed,       setSeed]       = useState("");
  const [trainBusy,  setTrainBusy]  = useState(false);
  const [trainDone,  setTrainDone]  = useState<{ model: string; bic: number } | null>(null);

  const [manualCsv, setManualCsv] = useState("");
  const csv = prepDone?.csv ?? manualCsv;

  async function onPrep(e: React.FormEvent) {
    e.preventDefault();
    setPrepBusy(true);
    setPrepDone(null);
    setTrainDone(null);
    try {
      if (mode === "student") {
        if (!sMat || !sPor) return toast.error("Provide both file paths");
        const r = await api.prep(sMat, sPor, modelName || "students");
        setPrepDone({ csv: r.csv, model_dir: r.model_dir });
        if (!modelName) setModelName("students");
        toast.success("Data prepared");
      } else {
        if (!file && !csvPath) return toast.error("Provide a file or CSV path");
        if (!modelName) return toast.error("Enter a model name first");
        const r = await api.prepAuto({ model_name: modelName, file: file ?? undefined, csv_path: csvPath || undefined, bins, rare_cutoff: rareCutoff });
        setPrepDone({ csv: r.csv, model_dir: r.model_dir });
        toast.success("Data prepared");
      }
    } catch (err) { toast.error(String(err)); }
    finally { setPrepBusy(false); }
  }

  async function onTrain(e: React.FormEvent) {
    e.preventDefault();
    if (!modelName) return toast.error("Enter a model name");
    if (!csv)       return toast.error("Prepare data first or enter a CSV path");
    setTrainBusy(true);
    setTrainDone(null);
    try {
      const r = await api.fit({
        model_name: modelName,
        csv,
        max_parents: maxParents,
        max_iters:   maxIters,
        whitelist:   whitelist || undefined,
        blacklist:   blacklist || undefined,
        row_cap:     rowCap    || undefined,
        seed:        seed      || undefined,
      });
      setTrainDone({ model: r.model, bic: r.bic });
      const models = await api.listModels();
      const m = models.models.find((x) => x.name === modelName);
      if (m) setActive(m);
      toast.success(`Trained — BIC ${r.bic.toFixed(2)}`);
    } catch (err) { toast.error(String(err)); }
    finally { setTrainBusy(false); }
  }

  return (
    <>
      <PageHeader
        title="Upload, prep & train"
        subtitle="Prepare your data then train a Bayesian network in one flow."
      />

      <div className="flex items-center gap-3 mb-3">
        <span className="w-6 h-6 rounded-full bg-[var(--color-accent)] text-white text-xs flex items-center justify-center font-semibold shrink-0">1</span>
        <span className="font-medium text-[var(--color-fg)]">Prepare data</span>
        {prepDone && <CheckCircle size={15} className="text-[var(--color-good)]" />}
      </div>

      <form onSubmit={onPrep}>
        <div className="flex gap-1 mb-4 p-1 bg-[var(--color-panel)] border border-[var(--color-border)] rounded-lg w-fit">
          {(["student", "auto"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setPrepDone(null); }}
              className={`px-4 py-1.5 rounded-md text-sm transition-colors ${
                mode === m
                  ? "bg-[var(--color-accent)] text-white font-medium"
                  : "text-[var(--color-muted)] hover:text-[var(--color-fg)]"
              }`}
            >
              {m === "student" ? "Student dataset" : "Any CSV"}
            </button>
          ))}
        </div>

        <Card className="mb-6">
          {mode === "student" ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <Field label="Math file (student-mat.csv)">
                <Input value={sMat} onChange={(e) => setSMat(e.target.value)} placeholder="data/student-mat.csv" />
              </Field>
              <Field label="Portuguese file (student-por.csv)">
                <Input value={sPor} onChange={(e) => setSPor(e.target.value)} placeholder="data/student-por.csv" />
              </Field>
              <Button type="submit" disabled={prepBusy}>
                {prepBusy ? "Preparing…" : "Merge & clean"}
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <Field label="Upload CSV">
                <Input type="file" accept=".csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </Field>
              <Field label="…or server path">
                <Input value={csvPath} onChange={(e) => setCsvPath(e.target.value)} placeholder="data/my_data.csv" />
              </Field>
              <Field label="Bins">
                <Input type="number" min={2} max={10} value={bins} onChange={(e) => setBins(+e.target.value)} />
              </Field>
              <Button type="submit" disabled={prepBusy}>
                {prepBusy ? "Preparing…" : "Run prep"}
              </Button>
            </div>
          )}

          {prepDone && (
            <div className="mt-4 pt-4 border-t border-[var(--color-border)] flex items-center gap-2 text-sm">
              <CheckCircle size={14} className="text-[var(--color-good)]" />
              <span className="text-[var(--color-muted)]">Ready:</span>
              <code className="font-mono text-xs bg-[var(--color-panel-2)] px-2 py-0.5 rounded">{prepDone.csv}</code>
            </div>
          )}
        </Card>
      </form>

      <div className="flex items-center gap-3 mb-3">
        <span className={`w-6 h-6 rounded-full text-xs flex items-center justify-center font-semibold shrink-0 ${prepDone ? "bg-[var(--color-accent)] text-white" : "bg-[var(--color-panel-2)] text-[var(--color-muted)]"}`}>2</span>
        <span className={`font-medium ${prepDone ? "text-[var(--color-fg)]" : "text-[var(--color-muted)]"}`}>Train</span>
        {trainDone && <CheckCircle size={15} className="text-[var(--color-good)]" />}
      </div>

      <form onSubmit={onTrain}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <div className="space-y-4">
              <Field label="Model name">
                <Input
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="e.g. students_v1"
                />
              </Field>

              <Field label="CSV path" hint={prepDone ? "auto-filled from prep" : "or enter manually"}>
                <Input
                  value={csv}
                  onChange={(e) => setManualCsv(e.target.value)}
                  placeholder="models/<name>/data.csv"
                  className={prepDone ? "bg-[var(--color-panel-2)] text-[var(--color-muted)]" : ""}
                  readOnly={!!prepDone}
                />
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Max parents">
                  <Input type="number" min={1} max={6} value={maxParents} onChange={(e) => setMaxParents(+e.target.value)} />
                </Field>
                <Field label="Max iterations">
                  <Input type="number" min={10} max={5000} value={maxIters} onChange={(e) => setMaxIters(+e.target.value)} />
                </Field>
              </div>

              <div>
                <div className="text-xs text-[var(--color-muted)] mb-2">Presets</div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => { setMaxParents(p.maxParents); setMaxIters(p.iters); toast.info(`Applied ${p.label}`); }}
                      className="px-2.5 py-1 rounded border border-[var(--color-border)] text-xs hover:border-[var(--color-accent)] transition-colors"
                    >
                      <span className="font-mono text-[var(--color-accent-2)]">{p.label}</span>
                      <span className="text-[var(--color-muted)] ml-1.5">{p.note}</span>
                    </button>
                  ))}
                </div>
              </div>

              <Button type="submit" disabled={trainBusy || (!csv && !prepDone)}>
                {trainBusy ? "Training…" : "Fit model"}
              </Button>
            </div>
          </Card>

          <Card>
            <div className="space-y-4">
              <Field label="Expert whitelist (JSON)" hint='seed known edges'>
                <Textarea rows={3} value={whitelist} onChange={(e) => setWhitelist(e.target.value)} placeholder='[["studytime","G3"],["Medu","G3"]]' />
              </Field>
              <Field label="Blacklist edges (JSON)">
                <Textarea rows={3} value={blacklist} onChange={(e) => setBlacklist(e.target.value)} placeholder="[]" />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Row cap" hint="optional subsample">
                  <Input value={rowCap} onChange={(e) => setRowCap(e.target.value)} placeholder="e.g. 3000" />
                </Field>
                <Field label="Seed">
                  <Input value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="7" />
                </Field>
              </div>
            </div>
          </Card>
        </div>

        {trainDone && (
          <Card className="mt-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <CheckCircle size={16} className="text-[var(--color-good)]" />
                <span className="font-medium">{trainDone.model}</span>
                <Tag tone="accent">BIC {trainDone.bic.toFixed(2)}</Tag>
              </div>
              <div className="flex gap-2 ml-auto">
                <Link href={`/models/${encodeURIComponent(modelName)}`}>
                  <Button variant="ghost">View model →</Button>
                </Link>
                <Link href="/inference">
                  <Button variant="ghost">Run inference →</Button>
                </Link>
              </div>
            </div>
          </Card>
        )}
      </form>
    </>
  );
}
