from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, Any
from .sample import gibbs_sample


def log_likelihood(df: pd.DataFrame, cpts, dag) -> float:
    ll = 0.0
    for _, row in df.iterrows():
        for x in dag.nodes:
            g = cpts[x]
            parents = list(dag.parents.get(x, []))
            sub = g
            for p in parents:
                sub = sub[sub[p] == row[p]]
            sub = sub[sub[x] == row[x]]
            p = float(sub["p"].sum() if len(sub) else 1e-12)
            ll += np.log(p)
    return float(ll)


def estimate_prob_gibbs(
    cpts,
    dag,
    query_var: str,
    query_val: Any,
    evidence: Dict[str, Any],
    iters: int = 2000,
    burn: int = 500,
    rng=None,
) -> float:
    rng = np.random.default_rng(rng)
    init = {}
    for n in dag.nodes:
        if n in evidence:
            init[n] = evidence[n]
        else:
            g = cpts[n]
            probs = g.groupby(n)["p"].sum()
            init[n] = rng.choice(probs.index.to_numpy(), p=(probs.values / probs.values.sum()))
    hits = 0
    kept = 0
    state = init
    for t in range(iters):
        state = gibbs_sample(cpts, dag, state, evidence, steps=1, rng=rng)
        if t >= burn:
            kept += 1
            hits += int(state[query_var] == query_val)
    return hits / max(1, kept)

