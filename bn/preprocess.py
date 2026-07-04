from __future__ import annotations
import pandas as pd
from pathlib import Path
from .discretize import bin_numeric, to_ordered_cat

COMMON_KEYS = [
    "school","sex","age","address","famsize","Pstatus",
    "Medu","Fedu","Mjob","Fjob","reason","guardian","nursery","internet"
]

KEEP_COLS = [
    "sex","age","address","Medu","Fedu","Mjob","Fjob","guardian",
    "studytime","failures","schoolsup","famsup","higher","internet",
    "goout","Dalc","Walc","health","absences","G1","G3"
]

BINS = {
    "age": dict(bins=[0,16,18,20,22,25,100], labels=["<=16","17-18","19-20","21-22","23-25","26+"]),
    "absences": dict(bins=[0,3,7,15,100], labels=["0-3","4-7","8-15","16+"]),
    "G1": dict(bins=[0,8,12,16,21], labels=["Low","Mid","High","VeryHigh"]),
    "G3": dict(bins=[0,8,12,16,21], labels=["Low","Mid","High","VeryHigh"]),
}
ORDINALS = {
    "studytime": ["1","2","3","4"],
    "failures": ["0","1","2","3"],  # >=3 → "3"
    "goout": ["1","2","3","4","5"],
    "Dalc": ["1","2","3","4","5"],
    "Walc": ["1","2","3","4","5"],
    "health": ["1","2","3","4","5"],
}
CATEGORICALS = ["sex","address","Mjob","Fjob","guardian","schoolsup","famsup","higher","internet"]


def _read_student_csv(path: str | Path) -> pd.DataFrame:
    path = Path(path)
    df = pd.read_csv(path, sep=None, engine="python")
    if df.shape[1] == 1:
        try:
            df = pd.read_csv(path, sep=";")
        except Exception:
            pass
    if df.shape[1] == 1:
        df = pd.read_csv(path, sep=",")
    df.columns = [str(c).strip().strip("\ufeff") for c in df.columns]
    return df


def _normalize_ordinal(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    if "failures" in out:
        out["failures"] = out["failures"].clip(upper=3).astype(int).astype(str)
    for col, cats in ORDINALS.items():
        if col in out:
            out[col] = to_ordered_cat(out[col], cats)
    return out


def merge_mat_por(path_mat: str | Path, path_por: str | Path) -> pd.DataFrame:
    d1 = _read_student_csv(path_mat)
    d2 = _read_student_csv(path_por)

    left_keys  = [k for k in COMMON_KEYS if k in d1.columns]
    right_keys = [k for k in COMMON_KEYS if k in d2.columns]
    keys = [k for k in COMMON_KEYS if k in left_keys and k in right_keys]

    if len(keys) < 5:
        shared = sorted(set(d1.columns) & set(d2.columns))
        if not shared:
            raise KeyError("No shared columns to merge on; check file delimiters and headers.")
        keys = shared

    df = pd.merge(d1, d2, on=keys, suffixes=("_mat","_por"))

    take = keys + [c for c in df.columns if c.endswith("_por")]
    if not take:
        return d1.copy()
    df = df[take].rename(columns=lambda c: c.replace("_por", ""))
    return df


def select_and_discretize(df: pd.DataFrame) -> pd.DataFrame:
    cols = [c for c in KEEP_COLS if c in df.columns]
    df = df[cols].copy()

    for c in CATEGORICALS:
        if c in df:
            df[c] = df[c].astype("category")

    df = _normalize_ordinal(df)

    for col, cfg in BINS.items():
        if col in df:
            df[col] = bin_numeric(df[col], cfg["bins"], cfg["labels"])
    return df


def run_preprocess(path_mat: str, path_por: str, out_csv: str) -> None:
    df = merge_mat_por(path_mat, path_por)
    df = select_and_discretize(df)
    out_path = Path(out_csv)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False)

