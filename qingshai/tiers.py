"""五档划分、动作矩阵与整组回代签名。

所有规则对应冻结研究 V8.1（训练段 07034–16154，验证段 17001–26147）。
号码一律使用 1 起始的整数。
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Sequence

# 行 = 旧档，列 = 新档；档号：0 热、1 偏上、2 均、3 偏下、4 冷。
# 1 保持、2 变档、3 进档、4 退档、5 跨档；0 为未定义转换，遇到必须报错。
ACTION_ROWS = ("14200", "31350", "24142", "55313", "05241")
ACTION = tuple(tuple(int(ch) for ch in row) for row in ACTION_ROWS)

# 前区 P4 固定顺序与冻结训练均值（每个窗口的候选数均值，原始精度）。
FRONT_CODES = (30110, 30020, 20111, 20201)
FRONT_MEANS = (
    35197.21359223301,
    11535.32801664355,
    14479.963938973648,
    7236.371012482663,
)

# 后区冻结结构库与训练期（1442 窗）累计候选数。
BACK_CODES = (45, 15, 13, 14)
BACK_TOTALS = {45: 2277, 15: 11191, 13: 16298, 14: 15129}
TRAIN_WINDOWS = 1442

# 旧档内位置 1–7 对应的中心分。
CENTER_POINTS = (1, 10, 100, 1000, 100, 10, 1)


def lex_compare(a: Sequence[int], b: Sequence[int]) -> int:
    """字典序比较，返回负、零、正。"""
    for x, y in zip(a, b):
        if x != y:
            return x - y
    return 0


@dataclass(frozen=True)
class Signature:
    """一组号码整组回代后的动作签名。"""

    path: tuple[int, ...]  # 五个角色码 5*旧档+新档，升序
    key: str  # 路径键，如 "0,7,11,18,24"
    code: int  # 前区为五位动作串整数；后区为两位动作码整数


class Window:
    """33 期滚动窗口。

    rows 按期号升序，每行是一个元组：前区为 5 个 1–35 的号码，后区为 2 个
    1–12 的号码。初始化时按完整 33 期确定旧档；``add(nums)`` 先移除窗口最早
    一期，再整组加入 ``nums`` 并重排全部号码。
    """

    def __init__(self, rows: Iterable[Sequence[int]]):
        rows = [tuple(row) for row in rows]
        if len(rows) != 33:
            raise ValueError(f"窗口必须恰好 33 期，收到 {len(rows)} 期")
        self.rows = rows
        self.back = len(rows[0]) == 2
        if not self.back and len(rows[0]) != 5:
            raise ValueError("每期号码数必须为前区 5 个或后区 2 个")
        self.n = 12 if self.back else 35
        self.hot = 2 if self.back else 7  # 热、冷档容量，同时也是均档容量
        self.side = 3 if self.back else 7  # 偏上、偏下档容量
        self.draw_size = len(rows[0])
        self.f = [0] * (self.n + 1)
        for row in rows:
            for x in row:
                self._check(x)
                self.f[x] += 1
        self.bands = self._rank()
        self.tier = [0] * (self.n + 1)
        for t, band in enumerate(self.bands):
            for x in band:
                self.tier[x] = t
        # 旧档固定后，把最早一期移出，等待 add() 加入整组候选。
        for x in rows[0]:
            self.f[x] -= 1

    def _check(self, x: int) -> None:
        if not 1 <= x <= self.n:
            raise ValueError(f"号码 {x} 超出范围 1–{self.n}")

    def _rank(self) -> tuple[tuple[int, ...], ...]:
        n, f, h, m = self.n, self.f, self.hot, self.side
        ordered = sorted(range(1, n + 1), key=lambda x: (-f[x], x))
        mid = ordered[h:-h]
        target = 33 * self.draw_size

        def distance(x: int) -> int:
            return abs(n * f[x] - target)

        avg = sorted(mid, key=lambda x: (distance(x), x))[:h]
        avg_set = set(avg)
        rest = [x for x in mid if x not in avg_set]
        return (
            tuple(ordered[:h]),
            tuple(rest[:m]),
            tuple(x for x in mid if x in avg_set),
            tuple(rest[m:]),
            tuple(ordered[-h:]),
        )

    def add(self, nums: Sequence[int]) -> Signature:
        """整组加入 nums，返回该组的动作签名（不改变窗口状态）。"""
        nums = tuple(nums)
        if len(nums) != self.draw_size or len(set(nums)) != len(nums):
            raise ValueError("整组回代的号码个数或去重不符合要求")
        for x in nums:
            self._check(x)
        f = self.f
        old_tier = self.tier
        for x in nums:
            f[x] += 1
        new_bands = self._rank()
        new_tier = [0] * (self.n + 1)
        for t, band in enumerate(new_bands):
            for x in band:
                new_tier[x] = t
        for x in nums:
            f[x] -= 1

        path = tuple(sorted(old_tier[x] * 5 + new_tier[x] for x in nums))
        acts = []
        for z in path:
            act = ACTION[z // 5][z % 5]
            if act == 0:
                raise ValueError(f"未定义的动作转换：旧档 {z // 5} → 新档 {z % 5}")
            acts.append(act)
        key = ",".join(str(z) for z in path)
        if self.back:
            # 后区：两个动作编号升序拼接，如 13 表示保持 + 进档。
            code = int("".join(str(x) for x in sorted(acts)))
        else:
            # 前区：五种动作各自的出现次数组成五位结构串，如 30110。
            tally = [0] * 6
            for x in acts:
                tally[x] += 1
            code = 0
            for x in range(1, 6):
                code = code * 10 + tally[x]
        return Signature(path=path, key=key, code=code)
