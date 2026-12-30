"""前区 V8.1 冻结模型：P4 结构选型 → P0 完整路径 → M0 中心分决胜。

逐期规则见 docs/02_front_model.md。
"""

from __future__ import annotations

from itertools import combinations
from typing import Iterable, Sequence

from .tiers import CENTER_POINTS, FRONT_CODES, Window

ALL_FRONT_5 = tuple(combinations(range(1, 36), 5))


def center_points(bands: Iterable[Sequence[int]]) -> list[int]:
    """每号中心分：档内位置 1–7 对应 1、10、100、1000、100、10、1。"""
    pts = [0] * 36
    for band in bands:
        for i, x in enumerate(band):
            pts[x] = CENTER_POINTS[i]
    return pts


def _frontier(U: list[int], L: list[tuple[int, ...]], bands) -> dict:
    """在活跃号 U 与合法五码集合 L 上求最高 K 前沿，并用 M0 决胜。"""
    pts = center_points(bands)

    def value(q: Sequence[int]) -> int:
        return sum(pts[x] for x in q)

    ids = set(L)
    memo: dict[tuple[int, ...], int] = {}

    def K(q: Sequence[int]) -> int:
        key = tuple(q)
        if key not in memo:
            memo[key] = sum(1 for c in combinations(q, 5) if c in ids)
        return memo[key]

    def rank_key(q: Sequence[int]):
        # 覆盖 K 降序，同覆盖字典序升序。
        return (-K(q), tuple(q))

    pools: dict[tuple[int, ...], tuple[int, ...]] = {}
    if len(U) <= 13:
        for q in combinations(U, 9):
            pools[q] = q
    else:
        # 启发式前沿：每个活跃号取“包含它的首组”和“中心分最高组”作种子。
        seeds = set()
        for x in U:
            containing = [a for a in L if x in a]
            seeds.add(containing[0])
            best = containing[0]
            for a in containing[1:]:
                # 同分保留先出现的一组（与冻结实现一致）。
                if value(a) > value(best):
                    best = a
            seeds.add(best)
        for seed in L:
            if seed not in seeds:
                continue
            q = list(seed)

            def more() -> list[int]:
                return [x for x in U if x not in q]

            while len(q) < 9:
                cands = [tuple(sorted(q + [x])) for x in more()]
                q = list(min(cands, key=rank_key))
            while tuple(q) not in pools:
                pools[tuple(q)] = tuple(q)
                outside = more()
                cands = [
                    tuple(sorted([z for z in q if z != y] + [x]))
                    for y in q
                    for x in outside
                ]
                nxt = min(cands, key=rank_key)
                if rank_key(nxt) >= rank_key(tuple(q)):
                    break
                q = list(nxt)

    choices = sorted(pools.values(), key=rank_key)
    cover = K(choices[0])
    best = [a for a in choices if K(a) == cover]  # 已按字典序升序
    plain9 = best[0]
    center9 = min(best, key=lambda q: (-value(q), tuple(q)))
    verified = sum(1 for c in combinations(center9, 5) if c in ids)
    if verified != cover:
        raise AssertionError("K 复查冲突")
    return {
        "cover": cover,
        "frontier": len(best),
        "plain9": list(plain9),
        "center9": list(center9),
        "centerScore": value(center9),
    }


def front(rows: Sequence[Sequence[int]], params: dict) -> dict:
    """对一个 33 期前区窗口执行 P4 → P0 → M0。

    params 需包含 codes、means、lib（训练路径计数库）。
    """
    w = Window(rows)
    codes = list(params.get("codes", FRONT_CODES))
    means = list(params["means"])
    libs = params["lib"]
    index = {code: i for i, code in enumerate(codes)}
    counts = [0] * len(codes)
    groups: dict[str, list[tuple[int, ...]]] = {}

    for a in ALL_FRONT_5:
        sig = w.add(a)
        i = index.get(sig.code)
        if i is None:
            continue
        counts[i] += 1
        lib = libs.get(str(sig.code))
        if lib and lib.get(sig.key):
            groups.setdefault(sig.key, []).append(a)

    ratios = [counts[i] / means[i] for i in range(len(codes))]
    best_i = 0
    for i in range(1, len(codes)):
        if ratios[i] > ratios[best_i]:
            best_i = i
    structure = codes[best_i]
    lib = libs[str(structure)]

    keys = [k for k in lib if k in groups]
    path_key = None
    if keys:
        path_key = min(
            keys,
            key=lambda k: (-lib[k], tuple(int(z) for z in k.split(","))),
        )
    L = groups.get(path_key, [])
    U = sorted({x for a in L for x in a})
    if not max(counts):
        status = "无结构"
    elif path_key is None:
        status = "无合法路径"
    elif len(U) < 9:
        status = "活跃号不足"
    else:
        status = "完成"

    out = {
        "bands": [list(b) for b in w.bands],
        "counts": counts,
        "ratios": ratios,
        "structure": structure,
        "path": [int(z) for z in path_key.split(",")] if path_key else None,
        "pathKey": path_key,
        "trainingCount": lib[path_key] if path_key else None,
        "oneSize": len(L),
        "active": len(U),
        "exactSearch": None if len(U) < 9 else len(U) <= 13,
        "centerScore": None,
        "plain9": None,
        "center9": None,
        "cover": None,
        "frontier": None,
        "status": status,
    }
    if len(U) >= 9:
        out.update(_frontier(U, L, w.bands))
    return out
