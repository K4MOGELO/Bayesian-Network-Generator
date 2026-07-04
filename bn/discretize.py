from __future__ import annotations
import pandas as pd
from typing import Sequence


def bin_numeric(s: pd.Series, bins: Sequence[float], labels: Sequence[str]) -> pd.Series:
    return pd.cut(s.astype(float), bins=bins, labels=labels, include_lowest=True, right=False)


def to_ordered_cat(s: pd.Series, categories: Sequence[str]) -> pd.Series:
    return pd.Categorical(s.astype(str), categories=list(categories), ordered=True)



