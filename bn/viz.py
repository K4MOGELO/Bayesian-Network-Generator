from __future__ import annotations
import os
import matplotlib

if not os.environ.get("DISPLAY"):
    try:
        matplotlib.use("Agg")
    except Exception:
        pass

import matplotlib.pyplot as plt
import networkx as nx
from pathlib import Path



def save_dag(dag, out_path: str, figsize=(9, 7), layout: str = "spring", seed: int = 7, dpi: int = 140):
    fig = plot_dag(dag, figsize=figsize, layout=layout, seed=seed)
    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out, dpi=dpi, bbox_inches="tight")
    plt.close(fig)


def print_cpt(cpt_df, max_rows=25, file=None):
    print(cpt_df.head(max_rows).to_string(index=False), file=file)


def plot_dag(dag, figsize=(9, 7), layout: str = "spring", seed: int = 7):
    G = nx.DiGraph()
    G.add_nodes_from(dag.nodes)
    for ch, ps in dag.parents.items():
        for p in ps:
            G.add_edge(p, ch)

    if layout == "kamada":
        pos = nx.kamada_kawai_layout(G)
    elif layout == "circular":
        pos = nx.circular_layout(G)
    elif layout == "shell":
        pos = nx.shell_layout(G)
    else:
        pos = nx.spring_layout(G, seed=seed)

    fig, ax = plt.subplots(figsize=figsize, layout="constrained")
    nx.draw(G, pos, with_labels=True, node_size=1800, font_size=9, arrowsize=12, ax=ax)
    return fig
