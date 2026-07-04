from __future__ import annotations
from pathlib import Path
import json
import pandas as pd
import numpy as np
from pandas.api.types import is_numeric_dtype

MISSING_CAT = "(Missing)"
RARE_CAT = "Other"

def _read_any_csv(path: str | Path) -> pd.DataFrame:
    path = Path(path)
    df = pd.read_csv(path, sep=None, engine="python")
    if df.shape[1] == 1:
        try: df = pd.read_csv(path, sep=";")
        except Exception: pass
    if df.shape[1] == 1:
        df = pd.read_csv(path, sep=",")
    df.columns = [str(c).strip().strip("\ufeff") for c in df.columns]
    return df

def _is_small_int_ordinal(s: pd.Series) -> bool:
    if not is_numeric_dtype(s): return False
    u = pd.Series(s.dropna().astype(float))
    if u.empty: return False
    iv = np.isclose(u, np.round(u))
    if iv.mean() < 0.98: return False
    vmin, vmax = int(u.min()), int(u.max())
    return (vmin >= 0 and vmax <= 7 and (vmax - vmin + 1) <= 7)

def _make_bin_labels(k: int) -> list[str]:
    return [f"B{i+1}" for i in range(k)]

def infer_schema(df: pd.DataFrame, bins: int = 4, rare_cutoff: float = 0.01) -> dict:
    schema = {"columns": {}, "params": {"bins": int(bins), "rare_cutoff": float(rare_cutoff)}}
    n = len(df)
    for col in df.columns:
        s = df[col]
        colinfo = {}
        if is_numeric_dtype(s):
            if _is_small_int_ordinal(s):
                cats = sorted(pd.unique(s.dropna().astype(int)))
                colinfo["type"] = "ordinal"
                colinfo["categories"] = [str(x) for x in cats]
            else:
                try:
                    q = pd.qcut(s, q=bins, duplicates="drop")
                    edges = sorted(q.cat.categories.left.tolist() + [q.cat.categories.right.tolist()[-1]])
                    k = len(edges) - 1
                    labels = _make_bin_labels(k)
                except Exception:
                    finite = s.replace([np.inf, -np.inf], np.nan).dropna()
                    if finite.empty:  
                        edges = [0, 1]
                        labels = ["B1"]
                    else:
                        edges = np.linspace(finite.min(), finite.max(), num=bins+1).tolist()
                        labels = _make_bin_labels(bins)
                colinfo["type"] = "numeric-binned"
                colinfo["bins"] = edges
                colinfo["labels"] = labels
        else:
            vc = s.astype(str).fillna(MISSING_CAT).value_counts(dropna=False)
            rare_thresh = max(1, int(np.ceil(rare_cutoff * n)))
            cats = [c for c, cnt in vc.items() if cnt >= rare_thresh]
            if MISSING_CAT not in cats: cats.append(MISSING_CAT)
            if RARE_CAT not in cats: cats.append(RARE_CAT)
            colinfo["type"] = "categorical"
            colinfo["categories"] = [str(c) for c in cats]
        schema["columns"][col] = colinfo
    return schema

def apply_schema(df: pd.DataFrame, schema: dict) -> pd.DataFrame:
    out = df.copy()
    for col, info in schema["columns"].items():
        if col not in out.columns:
            continue
        s = out[col]
        t = info["type"]
        if t == "numeric-binned":
            bins = info["bins"]; labels = info["labels"]
            s = pd.to_numeric(s, errors="coerce")
            s = pd.cut(s, bins=bins, labels=labels, include_lowest=True, right=True)
            out[col] = s.astype("category")
        elif t == "ordinal":
            cats = [str(c) for c in info["categories"]]
            s = s.astype("Int64").astype(str).replace("<NA>", MISSING_CAT)
            out[col] = pd.Categorical(s, categories=cats + [MISSING_CAT], ordered=True)
        elif t == "categorical":
            cats = [str(c) for c in info["categories"]]
            s = s.astype(str)
            s = s.where(s.notna(), MISSING_CAT)
            s = s.where(s.isin(cats), RARE_CAT)
            out[col] = pd.Categorical(s, categories=cats, ordered=False)
        else:
            out[col] = pd.Categorical(out[col].astype(str))
    return out

def run_preprocess_auto(csv_in: str, csv_out: str, schema_out: str,
                        bins: int = 4, rare_cutoff: float = 0.01) -> None:
    df = _read_any_csv(csv_in)
    schema = infer_schema(df, bins=bins, rare_cutoff=rare_cutoff)
    df_disc = apply_schema(df, schema)
    Path(csv_out).parent.mkdir(parents=True, exist_ok=True)
    Path(schema_out).parent.mkdir(parents=True, exist_ok=True)
    df_disc.to_csv(csv_out, index=False)
    Path(schema_out).write_text(json.dumps(schema, indent=2))

