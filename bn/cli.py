from __future__ import annotations
import argparse, json
from pathlib import Path
import pandas as pd

from .preprocess import run_preprocess
from .learn_struct import hill_climb
from .learn_cpt import learn_cpts
from .io import save_model, load_model
from .sample import ancestral_sample
from .infer import log_likelihood, estimate_prob_gibbs
from .metrics import marginal_kl, chi_square_test

from .autoprep import run_preprocess_auto


from .viz import save_dag, print_cpt


def cmd_prep(a):
    run_preprocess(a.mat, a.por, a.out)
    print(f"[prep] wrote {a.out}")


def cmd_prep_auto(a):
    run_preprocess_auto(a.csv, a.out, a.schema_out, bins=a.bins, rare_cutoff=a.rare_cutoff)
    print(f"[prep-auto] wrote {a.out} and schema {a.schema_out}")


def cmd_fit(a):
    df = pd.read_csv(a.csv)
    nodes = list(df.columns)
    wl = set(tuple(x) for x in (json.loads(a.whitelist) if a.whitelist else []))
    bl = set(tuple(x) for x in (json.loads(a.blacklist) if a.blacklist else []))
    dag, score = hill_climb(df, nodes, max_parents=a.max_parents, max_iters=a.max_iters, whitelist=wl, blacklist=bl)
    cpts = learn_cpts(df, dag)
    save_model(a.model_out, dag, cpts)
    print(f"[fit] model → {a.model_out}  (BIC≈{score:.2f})")


def cmd_sample(a):
    dag, cpts = load_model(a.model)
    topo = dag.topo_order()
    df = ancestral_sample(cpts, topo, a.n, rng=a.seed)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(a.out, index=False)
    print(f"[sample] generated {a.n} rows → {a.out}")


def cmd_ll(a):
    dag, cpts = load_model(a.model)
    df = pd.read_csv(a.csv)
    val = log_likelihood(df, cpts, dag)
    print(f"[eval] log-likelihood = {val:.3f}  (per row = {val/len(df):.5f})")


def cmd_pxe(a):
    dag, cpts = load_model(a.model)
    ev = json.loads(a.evidence)
    p = estimate_prob_gibbs(cpts, dag, a.query_var, a.query_val, ev, iters=a.iters, burn=a.burn, rng=a.seed)
    print(json.dumps({"P": p, "query": {a.query_var: a.query_val}, "evidence": ev}, indent=2))


def cmd_compare(a):
    real = pd.read_csv(a.real)
    synth = pd.read_csv(a.synth)
    cols = a.cols.split(",") if a.cols else list(set(real.columns) & set(synth.columns))
    for col in cols:
        if col not in real or col not in synth:
            continue
        kl = marginal_kl(real[col], synth[col])
        chi = chi_square_test(real[col], synth[col])
        print(f"[compare] {col:>12} | KL = {kl:.4f} | chi2 = stat {chi.statistic:.2f}, p={chi.pvalue:.4g}")



def cmd_viz(a):
    dag, _ = load_model(a.model)
    save_dag(
        dag,
        out_path=a.out,
        figsize=(a.width, a.height),
        layout=a.layout,
        seed=a.seed if a.seed is not None else 7,
        dpi=a.dpi,
    )
    print(f"[viz] DAG saved → {a.out}")


def cmd_cpt(a):
    _, cpts = load_model(a.model)
    var = a.var
    if var not in cpts:
        raise SystemExit(f"[cpt] Variable '{var}' not found in model.")
    print_cpt(cpts[var], max_rows=a.rows)


def main():
    ap = argparse.ArgumentParser(prog="bn", description="Bayesian Network Generator – CLI")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("prep", help="merge + clean + discretize")
    p.add_argument("--mat", required=True)
    p.add_argument("--por", required=True)
    p.add_argument("--out", default="data/processed/students_clean.csv")
    p.set_defaults(func=cmd_prep)

    p = sub.add_parser("fit", help="learn structure + CPTs")
    p.add_argument("--csv", default="data/processed/students_clean.csv")
    p.add_argument("--max-parents", type=int, default=3)
    p.add_argument("--max-iters", type=int, default=200)
    p.add_argument("--whitelist", help="JSON list of [u,v] edges allowed only", default=None)
    p.add_argument("--blacklist", help="JSON list of [u,v] edges to forbid", default=None)
    p.add_argument("--model-out", default="students_bn.json")
    p.set_defaults(func=cmd_fit)

    p = sub.add_parser("sample", help="ancestral sampling → CSV")
    p.add_argument("--model", default="students_bn.json")
    p.add_argument("--n", type=int, default=100)
    p.add_argument("--out", default="samples.csv")
    p.add_argument("--seed", type=int, default=None)
    p.set_defaults(func=cmd_sample)

    p = sub.add_parser("eval-ll", help="log-likelihood of a dataset under the model")
    p.add_argument("--model", default="students_bn.json")
    p.add_argument("--csv", required=True)
    p.set_defaults(func=cmd_ll)

    p = sub.add_parser("pxe", help="estimate P(X=v | evidence) via Gibbs")
    p.add_argument("--model", default="students_bn.json")
    p.add_argument("--query-var", required=True)
    p.add_argument("--query-val", required=True)
    p.add_argument("--evidence", required=True, help='JSON object, e.g. {"studytime":"4","Walc":"1"}')
    p.add_argument("--iters", type=int, default=2000)
    p.add_argument("--burn", type=int, default=500)
    p.add_argument("--seed", type=int, default=None)
    p.set_defaults(func=cmd_pxe)

    p = sub.add_parser("compare", help="compare real vs synth distributions (KL, chi2)")
    p.add_argument("--real", required=True)
    p.add_argument("--synth", required=True)
    p.add_argument("--cols", help="comma-separated columns; default: intersection")
    p.set_defaults(func=cmd_compare)



    p = sub.add_parser("viz", help="render the learned DAG to an image file")
    p.add_argument("--model", default="students_bn.json")
    p.add_argument("--out", default="figures/dag.png", help="output image path (.png/.pdf)")
    p.add_argument("--layout", choices=["spring","kamada","circular","shell"], default="spring")
    p.add_argument("--width", type=float, default=9.0, help="figure width in inches")
    p.add_argument("--height", type=float, default=7.0, help="figure height in inches")
    p.add_argument("--dpi", type=int, default=140)
    p.add_argument("--seed", type=int, default=7)
    p.set_defaults(func=cmd_viz)

    p = sub.add_parser("cpt", help="print the CPT for a variable")
    p.add_argument("--model", default="students_bn.json")
    p.add_argument("--var", required=True, help="variable name")
    p.add_argument("--rows", type=int, default=25, help="max rows to print")
    p.set_defaults(func=cmd_cpt)



    p = sub.add_parser("prep-auto", help="auto-detect schema, discretize, and save schema for any CSV")
    p.add_argument("--csv", required=True, help="input CSV (any tabular file)")
    p.add_argument("--out", default="data/processed/auto_clean.csv")
    p.add_argument("--schema-out", default="data/processed/auto_schema.json")
    p.add_argument("--bins", type=int, default=4, help="quantile bins for numeric columns")
    p.add_argument("--rare-cutoff", type=float, default=0.01, help="frequency threshold to group rare categories")
    p.set_defaults(func=cmd_prep_auto)

    args = ap.parse_args()
    args.func(args)

if __name__ == "__main__":
    main()

