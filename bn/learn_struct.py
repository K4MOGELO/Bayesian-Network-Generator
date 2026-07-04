from __future__ import annotations
import itertools, math
import pandas as pd
from .dag import DAG


def _node_score(df: pd.DataFrame, x: str, parents: list[str], N: int) -> float:
    if parents:
        counts = df.groupby(parents + [x], dropna=False).size().rename("n").reset_index()
        totals = counts.groupby(parents)["n"].transform("sum")
    else:
        counts = df.groupby([x], dropna=False).size().rename("n").reset_index()
        totals = pd.Series([counts["n"].sum()] * len(counts))

    x_levels = df[x].astype("category").cat.categories
    p = (counts["n"] + 1) / (totals + len(x_levels))
    ll = float((counts["n"] * p.clip(1e-12).map(math.log)).sum())

    parent_states = 1
    for par in parents:
        parent_states *= int(df[par].astype("category").cat.categories.size)
    k = parent_states * (len(x_levels) - 1)

    return ll - 0.5 * k * math.log(N)


def bic_score(df: pd.DataFrame, dag: DAG) -> float:
    N = len(df)
    return sum(_node_score(df, x, list(dag.parents.get(x, [])), N) for x in dag.nodes)


def hill_climb(
    df: pd.DataFrame,
    nodes: list[str],
    *,
    max_parents: int = 3,
    max_iters: int = 200,
    whitelist: set[tuple[str, str]] | None = None,
    blacklist: set[tuple[str, str]] | None = None,
):
    whitelist = whitelist or set()
    blacklist = blacklist or set()

    dag = DAG(list(nodes))
    for a, b in whitelist:
        dag.add_edge(a, b)

    N = len(df)
    cache: dict[str, float] = {x: _node_score(df, x, list(dag.parents.get(x, [])), N) for x in nodes}

    for _ in range(max_iters):
        best_delta = 0.0
        best_op: tuple | None = None

        for a, b in itertools.permutations(nodes, 2):
            if (a, b) in blacklist:
                continue

            pa_b = set(dag.parents.get(b, set()))
            pa_a = set(dag.parents.get(a, set()))
            edge_ab = a in pa_b
            edge_ba = b in pa_a

            if not edge_ab and not edge_ba and (a, b) not in whitelist:
                if len(pa_b) < max_parents and dag.add_edge(a, b):
                    new_b = _node_score(df, b, list(dag.parents.get(b, [])), N)
                    dag.remove_edge(a, b)
                    delta = new_b - cache[b]
                    if delta > best_delta:
                        best_delta, best_op = delta, ("add", a, b)

            if edge_ab and (a, b) not in whitelist:
                dag.remove_edge(a, b)
                new_b = _node_score(df, b, list(dag.parents.get(b, [])), N)
                dag.add_edge(a, b)
                delta = new_b - cache[b]
                if delta > best_delta:
                    best_delta, best_op = delta, ("remove", a, b)

            if edge_ab and (b, a) not in blacklist and (a, b) not in whitelist and (b, a) not in whitelist:
                if len(pa_a) < max_parents:
                    dag.remove_edge(a, b)
                    added = dag.add_edge(b, a)
                    if added:
                        new_a = _node_score(df, a, list(dag.parents.get(a, [])), N)
                        new_b = _node_score(df, b, list(dag.parents.get(b, [])), N)
                        dag.remove_edge(b, a)
                        dag.add_edge(a, b)
                        delta = (new_a + new_b) - (cache[a] + cache[b])
                        if delta > best_delta:
                            best_delta, best_op = delta, ("reverse", a, b)
                    else:
                        dag.add_edge(a, b)

        if best_op is None:
            break

        op, a, b = best_op
        if op == "add":
            dag.add_edge(a, b)
            cache[b] = _node_score(df, b, list(dag.parents.get(b, [])), N)
        elif op == "remove":
            dag.remove_edge(a, b)
            cache[b] = _node_score(df, b, list(dag.parents.get(b, [])), N)
        else:  # reverse
            dag.remove_edge(a, b)
            dag.add_edge(b, a)
            cache[a] = _node_score(df, a, list(dag.parents.get(a, [])), N)
            cache[b] = _node_score(df, b, list(dag.parents.get(b, [])), N)

    return dag, sum(cache.values())
