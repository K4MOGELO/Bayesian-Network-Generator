const SERVER_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
const BASE = typeof window === "undefined" ? SERVER_BASE : "/api";

async function call<T>(
  path: string,
  init?: RequestInit & { form?: Record<string, string | Blob | null | undefined> }
): Promise<T> {
  const { form, ...rest } = init ?? {};
  let body: BodyInit | undefined = rest.body as BodyInit | undefined;
  const headers: HeadersInit | undefined = rest.headers;

  if (form) {
    const fd = new FormData();
    for (const [k, v] of Object.entries(form)) {
      if (v === null || v === undefined) continue;
      fd.append(k, v as string | Blob);
    }
    body = fd;
  }

  const res = await fetch(`${BASE}${path}`, { ...rest, body, headers, cache: "no-store" });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) return res.json() as Promise<T>;
  return (await res.text()) as unknown as T;
}

export type ModelSummary = {
  name: string;
  paths: { model: string; schema: string; processed: string; dag: string };
  train?: {
    bic?: number;
    max_parents?: number;
    max_iters?: number;
    n_rows?: number;
    n_cols?: number;
    keep_cols?: string[] | null;
    row_cap?: number | null;
    seed?: number | null;
  };
  created_at?: string;
  updated_at?: string;
};

export type InspectResponse = {
  nodes: number;
  edges: number;
  node_list: string[];
  parents: Record<string, string[]>;
  indegree: Record<string, number>;
  outdegree: Record<string, number>;
  isolated: string[];
};

export type HistoryEntry = {
  when: string;
  bic: number;
  max_parents: number;
  max_iters: number;
  n_rows: number;
  n_cols: number;
};

export type WhatIfProb = { value: string; P: number };

export type CptJsonResponse =
  | { columns: string[]; rows: string[][] }
  | { text: string };

export const api = {
  health: () => call<{ ok: boolean; time: string }>("/health"),

  listModels: () => call<{ models: ModelSummary[] }>("/models"),

  inspect: (model_name: string) =>
    call<InspectResponse>(`/inspect?model_name=${encodeURIComponent(model_name)}`),

  history: (model_name: string) =>
    call<{ name: string; history: HistoryEntry[] }>(
      `/history?model_name=${encodeURIComponent(model_name)}`
    ),

  values: (model_name: string, varname: string, limit = 50) =>
    call<{ var: string; values: string[] }>(
      `/values?model_name=${encodeURIComponent(model_name)}&var=${encodeURIComponent(varname)}&limit=${limit}`
    ),

  mi: (model_name: string, cols: string[], row_cap = 5000) =>
    call<{ cols: string[]; matrix: number[][]; vmax: number; rows_used: number }>(
      `/mi?model_name=${encodeURIComponent(model_name)}&cols=${encodeURIComponent(cols.join(","))}&row_cap=${row_cap}`
    ),

  cptJson: (model: string, varname: string, max_rows = 30) =>
    call<CptJsonResponse>(
      `/cpt-json?model=${encodeURIComponent(model)}&var=${encodeURIComponent(varname)}&max_rows=${max_rows}`
    ),

  prepAuto: (form: {
    model_name: string;
    file?: File;
    csv_path?: string;
    bins: number;
    rare_cutoff: number;
  }) =>
    call<{ csv: string; schema: string; model_dir: string }>("/prep-auto", {
      method: "POST",
      form: {
        model_name: form.model_name,
        file: form.file,
        csv_path: form.csv_path,
        bins: String(form.bins),
        rare_cutoff: String(form.rare_cutoff),
      },
    }),

  prep: (mat: string, por: string, model_name: string) =>
    call<{ csv: string; model_dir: string }>("/prep", {
      method: "POST",
      form: { mat, por, model_name },
    }),

  fit: (form: {
    model_name: string;
    csv: string;
    max_parents: number;
    max_iters: number;
    whitelist?: string;
    blacklist?: string;
    keep_cols?: string;
    row_cap?: string;
    seed?: string;
  }) =>
    call<{ model: string; bic: number; dag: string; model_dir: string; meta: unknown }>("/fit", {
      method: "POST",
      form: Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v === undefined ? null : String(v)])
      ),
    }),

  sample: (model: string, n: number, model_name?: string, seed?: number) =>
    call<{ csv: string; rows: number }>("/sample", {
      method: "POST",
      form: {
        model,
        n: String(n),
        model_name,
        seed: seed !== undefined ? String(seed) : undefined,
      },
    }),

  whatif: (
    model_name: string,
    target: string,
    evidence: Record<string, string>,
    values?: string,
    iters = 800,
    burn = 200,
    seed?: number
  ) =>
    call<{
      model: string;
      target: string;
      evidence: Record<string, string>;
      iters: number;
      burn: number;
      probs: WhatIfProb[];
    }>("/whatif", {
      method: "POST",
      form: {
        model_name,
        target,
        evidence: JSON.stringify(evidence),
        values,
        iters: String(iters),
        burn: String(burn),
        seed: seed !== undefined ? String(seed) : undefined,
      },
    }),

  compare: (real: string, synth: string, cols?: string) =>
    call<{ metrics: { col: string; kl: number; chi2: { stat: number; p: number } }[] }>(
      "/compare",
      { method: "POST", form: { real, synth, cols } }
    ),
};

export const proxiedDagUrl = (model_name: string) =>
  `/api/viz?model_name=${encodeURIComponent(model_name)}&t=${Date.now()}`;
