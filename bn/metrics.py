from __future__ import annotations
import pandas as pd
from scipy.stats import entropy, chisquare


def marginal_kl(real: pd.Series, synth: pd.Series) -> float:
    pr = real.value_counts(normalize=True).sort_index()
    ps = synth.value_counts(normalize=True).reindex(pr.index, fill_value=0)
    pr = pr.clip(1e-9)
    ps = ps.clip(1e-9)
    return float(entropy(pr, ps))


def chi_square_test(real: pd.Series, synth: pd.Series):
    cr = real.value_counts().sort_index()
    cs = synth.value_counts().reindex(cr.index, fill_value=0)
    expected = cr.values * (cs.sum() / max(1, cr.sum()))
    return chisquare(cs.values, f_exp=expected)


