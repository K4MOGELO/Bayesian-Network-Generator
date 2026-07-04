from __future__ import annotations
import pandas as pd
from typing import Dict


def learn_cpts(df: pd.DataFrame, dag) -> Dict[str, pd.DataFrame]:
    cpts: Dict[str, pd.DataFrame] = {}
    for x in dag.nodes:
        parents = list(dag.parents.get(x, []))
        g = df.groupby(parents + [x], dropna=False).size().rename("n").reset_index()
        levels_x = df[x].astype("category").cat.categories
        totals = g.groupby(parents)["n"].transform("sum") if parents else pd.Series([g["n"].sum()] * len(g))
        g["p"] = (g["n"] + 1) / (totals + len(levels_x))
        cpts[x] = g
    return cpts


