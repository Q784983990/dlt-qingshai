"""前后区联合组合数学：756 个基础组合、18 格命中矩阵与池间重叠。"""

from __future__ import annotations

import math
from itertools import combinations
from typing import Iterable, Sequence

# R20 独立均匀开奖参考：18 格计数（总样本 C(35,5)*C(12,2) = 21425712）。
# 行是前区命中数 X=0..5，列是后区命中数 Y=0..2。
UNIFORM_MATRIX: tuple[tuple[int, int, int], ...] = (
    (1841840, 2104960, 394680),
    (3767400, 4305600, 807300),
    (2620800, 2995200, 561600),
    (764400, 873600, 163800),
    (91728, 104832, 19656),
    (3528, 4032, 756),
)
UNIFORM_TOTAL = 21425712


def expand_pool(front9: Sequence[int], back4: Sequence[int]) -> list[tuple[int, ...]]:
    """把一个前九后四池展开为 126×6=756 个基础组合（5 个前区 + 2 个后区）。"""
    front = sorted(set(int(x) for x in front9))
    back = sorted(set(int(x) for x in back4))
    if len(front) != 9 or len(back) != 4:
        raise ValueError("需要一个 9 个前区号 + 4 个后区号的池")
    return [
        f + b
        for f in combinations(front, 5)
        for b in combinations(back, 2)
    ]


def overlap(
    front_a: Sequence[int],
    back_a: Sequence[int],
    front_b: Sequence[int],
    back_b: Sequence[int],
) -> int:
    """两池共享 a 个前区号、b 个后区号时，基础组合交集为 C(a,5)×C(b,2)。"""
    a = len(set(front_a) & set(front_b))
    b = len(set(back_a) & set(back_b))
    return math.comb(a, 5) * math.comb(b, 2)


def union_size(pools: Iterable[tuple[Sequence[int], Sequence[int]]]) -> int:
    """多个池展开后的唯一基础组合数（按完整键去重）。"""
    keys = set()
    for front, back in pools:
        keys.update(expand_pool(front, back))
    return len(keys)


def joint_hits(
    front9: Sequence[int],
    back4: Sequence[int],
    draw_front: Sequence[int],
    draw_back: Sequence[int],
) -> dict:
    """计算前区命中 X、后区命中 Y 及联合格 3X+Y（0–17）。"""
    X = len(set(front9) & set(draw_front))
    Y = len(set(back4) & set(draw_back))
    return {"X": X, "Y": Y, "cell": 3 * X + Y}
