from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Any, Dict, List


def _filter_rows(df: pd.DataFrame, cond: Dict[str, Any]) -> pd.DataFrame:
    sub = df
    for k, v in cond.items():
        if k in sub.columns:
            sub = sub[sub[k] == v]
    return sub


def ancestral_sample(cpts: dict[str, pd.DataFrame], topo: List[str], n: int, rng=None) -> pd.DataFrame:
    rng = np.random.default_rng(rng)
    rows: list[dict[str, Any]] = []
    for _ in range(n):
        row: Dict[str, Any] = {}
        for x in topo:
            g = cpts[x]
            parents = [c for c in g.columns if c not in ("n", "p", x)]
            sub = _filter_rows(g, {p: row[p] for p in parents}) if parents else g
            probs = sub["p"].to_numpy()
            states = sub[x].to_numpy()
            probs = probs / probs.sum()
            row[x] = rng.choice(states, p=probs)
        rows.append(row)
    return pd.DataFrame(rows)


def gibbs_once(cpts: dict[str, pd.DataFrame], dag, state: Dict[str, Any], x: str, children: dict[str, set[str]], rng) -> None:
    g = cpts[x]
    parents = list(dag.parents.get(x, []))
    vals = g[x].drop_duplicates().to_numpy()
    logps = []
    for v in vals:
        sub = _filter_rows(g, {**{p: state[p] for p in parents}, x: v})
        p_x = float(sub["p"].sum() if len(sub) else 1e-12)
        logp = np.log(p_x)
        for ch in children.get(x, set()):
            gc = cpts[ch]
            pchs = list(dag.parents.get(ch, []))
            cond = {**{p: state[p] for p in pchs}, x: v}
            subc = _filter_rows(gc, {**cond, ch: state[ch]})
            p_c = float(subc["p"].sum() if len(subc) else 1e-12)
            logp += np.log(p_c)
        logps.append(logp)
    logps = np.array(logps)
    ps = np.exp(logps - logps.max())
    ps = ps / ps.sum()
    state[x] = rng.choice(vals, p=ps)


def gibbs_sample(
    cpts: dict[str, pd.DataFrame],
    dag,
    init_row: Dict[str, Any],
    clamp: Dict[str, Any],
    steps: int = 1000,
    rng=None,
) -> Dict[str, Any]:
    rng = np.random.default_rng(rng)
    state = {k: v for k, v in init_row.items()}
    state.update(clamp)
    nodes = [n for n in dag.nodes if n not in clamp]
    children = dag.children_map()
    for _ in range(steps):
        for x in nodes:
            gibbs_once(cpts, dag, state, x, children, rng)
    return state


