import io, json, os, time
from datetime import datetime
from pathlib import Path

import pandas as pd
import numpy as np
from fastapi import FastAPI, UploadFile, File, Form, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse, JSONResponse

from bn.preprocess import run_preprocess
from bn.autoprep import run_preprocess_auto
from bn.learn_struct import hill_climb
from bn.learn_cpt import learn_cpts
from bn.io import save_model, load_model
from bn.sample import ancestral_sample
from bn.infer import log_likelihood, estimate_prob_gibbs
from bn.metrics import marginal_kl, chi_square_test
from bn.viz import save_dag, print_cpt

APP = FastAPI(title="BN Server", version="1.1")

APP.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ALLOW_ORIGINS", "http://localhost:3000").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_DIR = Path(os.getenv("BN_DATA_DIR", "data"))
PROC_DIR = DATA_DIR / "processed"
FIG_DIR = Path("figures")
MODELS_DIR = Path("models")
SAMPLES_DIR = Path("samples")

for d in [DATA_DIR, PROC_DIR, FIG_DIR, MODELS_DIR, SAMPLES_DIR]:
    d.mkdir(parents=True, exist_ok=True)

def _json(s):
    try:
        return json.loads(s) if s is not None else None
    except Exception:
        return None

def _model_dir(name):
    d = MODELS_DIR / name
    d.mkdir(parents=True, exist_ok=True)
    return d

def _write_meta(model_dir, meta):
    (model_dir / "meta.json").write_text(json.dumps(meta, indent=2))

def _read_meta(model_dir):
    p = model_dir / "meta.json"
    return json.loads(p.read_text()) if p.exists() else {}

def _utcnow():
    return datetime.utcnow().replace(microsecond=0).isoformat() + "Z"

@APP.get("/health")
def health():
    return {"ok": True, "time": _utcnow()}

@APP.post("/upload")
async def upload_csv(file: UploadFile = File(...)):
    safe_name = Path(file.filename).name
    raw_path = DATA_DIR / safe_name
    raw_path.write_bytes(await file.read())
    return {"path": str(raw_path)}

@APP.post("/prep-auto")
async def prep_auto(
    model_name: str = Form(...),
    file = File(None),
    csv_path = Form(None),
    bins: int = Form(4),
    rare_cutoff: float = Form(0.01),
):
    if file is None and not csv_path:
        return JSONResponse({"error": "Provide file or csv_path"}, status_code=400)
    if file is not None:
        src = DATA_DIR / file.filename
        src.write_bytes(await file.read())
    else:
        src = Path(csv_path)
    mdir = _model_dir(model_name)
    processed = mdir / "data.csv"
    schema = mdir / "schema.json"
    run_preprocess_auto(str(src), str(processed), str(schema), bins=bins, rare_cutoff=rare_cutoff)
    meta = _read_meta(mdir)
    meta.update({
        "name": model_name,
        "created_at": meta.get("created_at", _utcnow()),
        "updated_at": _utcnow(),
        "paths": {
            "model": str(mdir / "model.json"),
            "schema": str(schema),
            "processed": str(processed),
            "dag": str(mdir / "dag.png"),
        },
        "preprocess": {"bins": bins, "rare_cutoff": rare_cutoff},
    })
    _write_meta(mdir, meta)
    return {"csv": str(processed), "schema": str(schema), "model_dir": str(mdir)}

@APP.post("/prep")
def prep(mat: str = Form(...), por: str = Form(...), model_name: str = Form("students")):
    mdir = _model_dir(model_name)
    out = mdir / "processed.csv"
    run_preprocess(mat, por, str(out))
    meta = _read_meta(mdir)
    meta.update({
        "name": model_name,
        "updated_at": _utcnow(),
        "paths": {**meta.get("paths", {}), "processed": str(out)},
    })
    _write_meta(mdir, meta)
    return {"csv": str(out), "model_dir": str(mdir)}

@APP.post("/fit")
def fit(
    model_name: str = Form(...),
    csv: str = Form(...),
    max_parents: int = Form(3),
    max_iters: int = Form(200),
    whitelist = Form(None),
    blacklist = Form(None),
    keep_cols = Form(None),
    row_cap = Form(None),
    seed = Form(None),
):
    mdir = _model_dir(model_name)
    print(f"[fit] model={model_name} reading {csv}", flush=True)
    df = pd.read_csv(csv)
    if keep_cols:
        cols = [c.strip() for c in keep_cols.split(",") if c.strip() in df.columns]
        if cols:
            df = df[cols]
            print(f"[fit] keep_cols → {len(cols)} columns", flush=True)
    if row_cap is not None and len(df) > int(row_cap):
        df = df.sample(n=int(row_cap), random_state=7)
        print(f"[fit] row_cap={row_cap} → df={df.shape}", flush=True)
    nodes = list(df.columns)
    wl = set(tuple(x) for x in (_json(whitelist) or []))
    bl = set(tuple(x) for x in (_json(blacklist) or []))
    t0 = time.time()
    print(f"[fit] hill_climb start (parents={max_parents}, iters={max_iters})", flush=True)
    dag, score = hill_climb(df, nodes, max_parents=max_parents, max_iters=max_iters, whitelist=wl, blacklist=bl)
    print(f"[fit] hill_climb done in {time.time()-t0:.2f}s; BIC≈{score:.2f}", flush=True)
    print("[fit] learning CPTs…", flush=True)
    cpts = learn_cpts(df, dag)
    model_path = mdir / "model.json"
    print(f"[fit] saving model → {model_path}", flush=True)
    save_model(str(model_path), dag, cpts)
    dag_path = mdir / "dag.png"
    try:
        save_dag(dag, out_path=str(dag_path), figsize=(9, 7), layout="spring", seed=7, dpi=140)
    except Exception as e:
        print(f"[fit] DAG render failed: {e}", flush=True)
    meta = _read_meta(mdir)
    meta.update({
        "name": model_name,
        "updated_at": _utcnow(),
        "train": {
            "bic": float(score),
            "max_parents": max_parents,
            "max_iters": max_iters,
            "keep_cols": keep_cols.split(",") if keep_cols else None,
            "row_cap": row_cap,
            "seed": seed,
            "n_rows": int(len(df)),
            "n_cols": int(len(nodes)),
        },
        "paths": {
            "model": str(model_path),
            "schema": meta.get("paths", {}).get("schema", str(mdir / "schema.json")),
            "processed": meta.get("paths", {}).get("processed", str(mdir / "processed.csv")),
            "dag": str(dag_path),
        },
    })
    _write_meta(mdir, meta)
    hist = meta.get("history", [])
    hist.append({
        "when": _utcnow(),
        "bic": float(score),
        "max_parents": max_parents,
        "max_iters": max_iters,
        "n_rows": int(len(df)),
        "n_cols": int(len(nodes)),
    })
    meta["history"] = hist[-50:]
    _write_meta(mdir, meta)
    return {
        "model": str(model_path),
        "bic": score,
        "dag": str(dag_path),
        "model_dir": str(mdir),
        "meta": meta,
    }

@APP.get("/viz")
def viz(
    model = Query(None),
    model_name = Query(None),
    layout: str = Query("spring"),
    width: float = 9.0, height: float = 7.0, dpi: int = 140, seed: int = 7
):
    if not model and not model_name:
        return JSONResponse({"error": "Provide ?model=path or ?model_name=name"}, status_code=400)
    if model_name:
        mdir = _model_dir(model_name)
        model = str(mdir / "model.json")
        out = mdir / "dag.png"
    else:
        out = FIG_DIR / "dag.png"
    dag, _ = load_model(model)
    save_dag(dag, out_path=str(out), figsize=(width, height), layout=layout, seed=seed, dpi=dpi)
    return FileResponse(str(out), media_type="image/png")

@APP.post("/sample")
def sample(
    model: str = Form(...),
    n: int = Form(100),
    seed = Form(None),
    model_name = Form(None),
):
    dag, cpts = load_model(model)
    topo = dag.topo_order()
    df = ancestral_sample(cpts, topo, n, rng=seed)
    if model_name:
        mdir = _model_dir(model_name)
        (mdir / "samples").mkdir(exist_ok=True)
        out = mdir / "samples" / f"synth_{int(time.time())}.csv"
    else:
        out = SAMPLES_DIR / "samples.csv"
    df.to_csv(out, index=False)
    return {"csv": str(out), "rows": int(len(df))}

@APP.post("/eval-ll")
def eval_ll(model: str = Form(...), csv: str = Form(...)):
    dag, cpts = load_model(model)
    df = pd.read_csv(csv)
    val = log_likelihood(df, cpts, dag)
    return {"log_likelihood": float(val), "per_row": float(val/len(df))}

@APP.post("/pxe")
def pxe(
    model: str = Form(...),
    query_var: str = Form(...),
    query_val: str = Form(...),
    evidence: str = Form(...),
    iters: int = Form(2000),
    burn: int = Form(500),
    seed = Form(None),
):
    dag, cpts = load_model(model)
    ev = _json(evidence) or {}
    p = estimate_prob_gibbs(cpts, dag, query_var, query_val, ev, iters=iters, burn=burn, rng=seed)
    return {"P": p, "query": {query_var: query_val}, "evidence": ev}

@APP.post("/compare")
def compare(real: str = Form(...), synth: str = Form(...), cols = Form(None)):
    real_df, synth_df = pd.read_csv(real), pd.read_csv(synth)
    columns = cols.split(",") if cols else list(set(real_df.columns) & set(synth_df.columns))
    out = []
    for col in columns:
        if col not in real_df or col not in synth_df:
            continue
        kl = float(marginal_kl(real_df[col], synth_df[col]))
        chi = chi_square_test(real_df[col], synth_df[col])
        out.append({"col": col, "kl": kl, "chi2": {"stat": float(chi.statistic), "p": float(chi.pvalue)}})
    return {"metrics": out}

@APP.get("/cpt")
def cpt(model: str = Query(...), var: str = Query(...), rows: int = Query(25)):
    _, cpts = load_model(model)
    if var not in cpts:
        return JSONResponse({"error": f"Variable '{var}' not in model."}, status_code=404)
    buf = io.StringIO()
    print_cpt(cpts[var], max_rows=rows, file=buf)
    buf.seek(0)
    return StreamingResponse(iter([buf.read()]), media_type="text/plain")

@APP.get("/models")
def list_models():
    items = []
    for d in sorted(MODELS_DIR.glob("*")):
        if d.is_dir() and (d / "model.json").exists():
            meta = _read_meta(d)
            items.append({
                "name": d.name,
                "paths": meta.get("paths", {
                    "model": str(d / "model.json"),
                    "schema": str(d / "schema.json"),
                    "processed": str(d / "processed.csv"),
                    "dag": str(d / "dag.png"),
                }),
                "train": meta.get("train", {}),
                "created_at": meta.get("created_at"),
                "updated_at": meta.get("updated_at"),
            })
    return {"models": items}

@APP.get("/inspect")
def inspect(model = Query(None), model_name = Query(None)):
    if not model and not model_name:
        return JSONResponse({"error": "Provide ?model=path or ?model_name=name"}, status_code=400)
    if model_name:
        model = str(_model_dir(model_name) / "model.json")
    if not Path(model).exists():
        return JSONResponse({"error": f"Model not found: {model}"}, status_code=404)
    dag, _cpts = load_model(model)
    node_list = list(dag.nodes)
    def _parents_of(v):
        par_attr = getattr(dag, "parents", None)
        if callable(par_attr):
            return list(par_attr(v))
        if par_attr is not None:
            try:
                return list(par_attr.get(v, []))
            except AttributeError:
                try:
                    return list(par_attr[v])
                except Exception:
                    pass
        if hasattr(dag, "parents_of") and callable(getattr(dag, "parents_of")):
            return list(dag.parents_of(v))
        return []
    parents = {v: sorted(_parents_of(v)) for v in node_list}
    indeg = {v: len(parents[v]) for v in node_list}
    outdeg = {v: 0 for v in node_list}
    for v in node_list:
        for p in parents[v]:
            outdeg[p] = outdeg.get(p, 0) + 1
    isolated = [v for v in node_list if indeg[v] == 0 and outdeg.get(v, 0) == 0]
    n_nodes = len(node_list)
    n_edges = sum(indeg.values())
    return {
        "nodes": n_nodes,
        "edges": n_edges,
        "node_list": node_list,
        "parents": parents,
        "indegree": indeg,
        "outdegree": outdeg,
        "isolated": isolated,
    }

@APP.get("/history")
def history(model_name: str = Query(...)):
    mdir = _model_dir(model_name)
    meta = _read_meta(mdir)
    return {"name": model_name, "history": meta.get("history", [])}

@APP.get("/values")
def values(model_name: str = Query(...), var: str = Query(...), limit: int = Query(1000)):
    mdir = _model_dir(model_name)
    proc = Path(_read_meta(mdir).get("paths", {}).get("processed", mdir / "processed.csv"))
    if not proc.exists():
        return JSONResponse({"error": f"Processed CSV not found for {model_name}"}, status_code=404)
    df = pd.read_csv(proc, usecols=[var])
    vals = sorted(df[var].dropna().astype(str).unique().tolist())
    if len(vals) > limit:
        vals = vals[:limit]
    return {"var": var, "values": vals}

def _mi_discrete(a, b):
    x = a.astype(str)
    y = b.astype(str)
    ct = pd.crosstab(x, y)
    n = ct.values.sum()
    if n == 0:
        return 0.0
    Pxy = ct / n
    Px = Pxy.sum(axis=1).values.reshape(-1, 1)
    Py = Pxy.sum(axis=0).values.reshape(1, -1)
    with np.errstate(divide="ignore", invalid="ignore"):
        ratio = Pxy.values / (Px @ Py)
        log_ratio = np.log(ratio, where=(ratio > 0))
        mi = float(np.nansum(Pxy.values * log_ratio))
    return mi

@APP.get("/mi")
def mi_matrix(
    model_name: str = Query(...),
    cols: str = Query(...),
    row_cap = Query(5000),
):
    mdir = _model_dir(model_name)
    proc = Path(_read_meta(mdir).get("paths", {}).get("processed", mdir / "processed.csv"))
    if not proc.exists():
        return JSONResponse({"error": f"Processed CSV not found for {model_name}"}, status_code=404)
    col_list = [c.strip() for c in cols.split(",") if c.strip()]
    if not col_list:
        return JSONResponse({"error": "No columns provided"}, status_code=400)
    df = pd.read_csv(proc, usecols=col_list)
    if row_cap is not None and len(df) > int(row_cap):
        df = df.sample(n=int(row_cap), random_state=42)
    k = len(col_list)
    mat = [[0.0]*k for _ in range(k)]
    for i in range(k):
        for j in range(i, k):
            val = 0.0 if i == j else _mi_discrete(df[col_list[i]], df[col_list[j]])
            mat[i][j] = mat[j][i] = float(val)
    vmax = max((max(r) for r in mat), default=0.0)
    return {"cols": col_list, "matrix": mat, "vmax": float(vmax), "rows_used": int(len(df))}

@APP.post("/whatif")
def whatif(
    model_name: str = Form(...),
    target: str = Form(...),
    evidence: str = Form("{}"),
    values = Form(None),
    iters: int = Form(2000),
    burn: int = Form(500),
    seed = Form(None),
):
    mdir = _model_dir(model_name)
    model_path = mdir / "model.json"
    if not model_path.exists():
        return JSONResponse({"error": f"Model not found for {model_name}"}, status_code=404)
    _, cpts = load_model(str(model_path))
    ev = _json(evidence) or {}
    if values:
        vals = [v.strip() for v in values.split(",") if v.strip()]
    else:
        proc = Path(_read_meta(mdir).get("paths", {}).get("processed", mdir / "processed.csv"))
        if not proc.exists():
            return JSONResponse({"error": "No values provided and processed.csv missing"}, status_code=400)
        seri = pd.read_csv(proc, usecols=[target])[target].astype(str)
        counts = seri.value_counts()
        vals = counts.index.tolist()[:20]
    dag, cpts = load_model(str(model_path))
    probs = []
    for v in vals:
        p = estimate_prob_gibbs(cpts, dag, target, v, ev, iters=iters, burn=burn, rng=seed)
        probs.append({"value": v, "P": float(p)})
    return {
        "model": str(model_path),
        "target": target,
        "evidence": ev,
        "iters": iters,
        "burn": burn,
        "probs": probs,
    }

@APP.get("/cpt-json")
def cpt_json(model: str = Query(...), var: str = Query(...), max_rows: int = Query(25)):
    dag, cpts = load_model(model)
    if var not in cpts:
        return JSONResponse({"error": f"Variable '{var}' not in model."}, status_code=404)
    cpt = cpts[var]
    try:
        df = cpt
        if hasattr(df, "reset_index"):
            df = df.reset_index()
        rows = df.head(max_rows).fillna("").astype(str)
        return {"columns": list(rows.columns), "rows": rows.values.tolist()}
    except Exception:
        buf = io.StringIO()
        print_cpt(cpts[var], max_rows=max_rows, file=buf)
        buf.seek(0)
        return {"text": buf.read()}

