from __future__ import annotations
from typing import Dict, List, Set
from collections import defaultdict


class DAG:
    def __init__(self, nodes: List[str]):
        self.nodes = list(nodes)
        self.parents: Dict[str, Set[str]] = defaultdict(set)

    def add_edge(self, u: str, v: str) -> bool:
        if u == v:
            return False
        if self._creates_cycle(u, v):
            return False
        self.parents[v].add(u)
        return True

    def remove_edge(self, u: str, v: str) -> None:
        if v in self.parents and u in self.parents[v]:
            self.parents[v].remove(u)

    def children_map(self) -> Dict[str, Set[str]]:
        ch = {n: set() for n in self.nodes}
        for c, ps in self.parents.items():
            for p in ps:
                ch[p].add(c)
        return ch

    def _creates_cycle(self, u: str, v: str) -> bool:
        ch = self.children_map()
        stack = [v]
        seen: Set[str] = set()
        while stack:
            x = stack.pop()
            if x == u:
                return True
            if x in seen:
                continue
            seen.add(x)
            stack.extend(ch[x])
        return False

    def topo_order(self) -> List[str]:
        indeg = {n: 0 for n in self.nodes}
        for c, ps in self.parents.items():
            indeg[c] += len(ps)
        q = [n for n, d in indeg.items() if d == 0]
        out: List[str] = []
        while q:
            n = q.pop()
            out.append(n)
            for ch, ps in self.parents.items():
                if n in ps:
                    indeg[ch] -= 1
                    if indeg[ch] == 0:
                        q.append(ch)
        if len(out) != len(self.nodes):
            raise ValueError("Cycle detected")
        return out


