from __future__ import annotations
from pathlib import Path
import json
import pandas as pd
from .dag import DAG


def save_model(path: str | Path, dag: DAG, cpts: dict[str, pd.DataFrame]) -> None:
    obj = {
        "nodes": dag.nodes,
        "parents": {k: list(v) for k, v in dag.parents.items()},
        "cpts": {k: v.to_dict(orient="records") for k, v in cpts.items()},
    }
    Path(path).write_text(json.dumps(obj, indent=2))


def load_model(path: str | Path) -> tuple[DAG, dict[str, pd.DataFrame]]:
    obj = json.loads(Path(path).read_text())
    dag = DAG(obj["nodes"]) 
    for ch, ps in obj["parents"].items():
        for p in ps:
            dag.add_edge(p, ch)
    cpts = {k: pd.DataFrame(v) for k, v in obj["cpts"].items()}
    return dag, cpts


