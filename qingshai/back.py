"""后区模型：F1 冻结结构覆盖规则四码池，以及 H0 均匀随机参考池。"""

from __future__ import annotations

from itertools import combinations
from typing import Sequence

from .tiers import BACK_CODES, BACK_TOTALS, TRAIN_WINDOWS, Window

# 495 个四码池，按升序四元组字典序编号 0–494（H0 的等概率抽样空间）。
POOLS: tuple[tuple[int, int, int, int], ...] = tuple(combinations(range(1, 13), 4))


def back(rows: Sequence[Sequence[int]], params: dict) -> dict:
    """对一个 33 期后区窗口执行 F1 规则。

    返回各结构候选对数 N、候选对数与训练均值的比 R、选中结构 target，
    以及按最大 C、最大 T、字典序选出的四码池 four。
    """
    w = Window(rows)
    totals = params.get("totals", BACK_TOTALS)
    codes = list(params.get("backCodes", BACK_CODES))
    N = {code: 0 for code in codes}
    pairs: list[tuple[int, tuple[int, int]]] = []

    for a in combinations(range(1, 13), 2):
        sig = w.add(a)
        if sig.code in N:
            N[sig.code] += 1
            pairs.append((sig.code, a))

    present = [c for c in codes if N[c]]
    target = None
    for c in present:
        if target is None:
            target = c
            continue
        left = N[c] * totals[str(target)]
        right = N[target] * totals[str(c)]
        if left > right or (left == right and c < target):
            target = c

    R = [N[x] * TRAIN_WINDOWS / totals[str(x)] for x in codes]
    out = {
        "N": N,
        "R": R,
        "target": target,
        "four": None,
        "maxC": None,
        "cTies": None,
        "maxT": None,
        "finalTies": None,
    }
    if target is None:
        return out

    edges = [pair for code, pair in pairs if code == target]
    degree = [0] * 13
    for a, b in edges:
        degree[a] += 1
        degree[b] += 1

    scored = []
    for q in POOLS:
        qs = set(q)
        C = sum(1 for a, b in edges if a in qs and b in qs)
        T = sum(degree[x] for x in q)
        scored.append((q, C, T))
    scored.sort(key=lambda item: (-item[1], -item[2], item[0]))
    q, C, T = scored[0]
    out.update(
        four=list(q),
        maxC=C,
        cTies=sum(1 for x in scored if x[1] == C),
        maxT=T,
        finalTies=sum(1 for x in scored if x[1] == C and x[2] == T),
    )
    return out


def h0_index_ok(index: int) -> bool:
    return 0 <= index < len(POOLS)


def h0_pool(index: int) -> list[int]:
    """按冻结字典序编号取 H0 四码池；编号必须为 0–494。"""
    if not h0_index_ok(index):
        raise ValueError("H0 编号必须在 0–494 之间")
    return list(POOLS[index])
