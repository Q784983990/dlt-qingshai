"""数据读取与冻结参数。"""

from __future__ import annotations

import csv
import io
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CSV = REPO_ROOT / "data" / "draws_frozen.csv"
DEFAULT_PARAMS = REPO_ROOT / "data" / "frozen_params.json"

CSV_HEADER = ["期号", "开奖日期", "前区1", "前区2", "前区3", "前区4", "前区5", "后区1", "后区2"]


@dataclass(frozen=True)
class Draw:
    issue: str
    date: str
    front: tuple[int, ...]
    back: tuple[int, ...]


def load_draws(path: str | Path = DEFAULT_CSV) -> list[Draw]:
    """读取开奖 CSV（UTF-8，可带 BOM），期号保留前导零。"""
    text = Path(path).read_bytes().decode("utf-8-sig")
    reader = csv.reader(io.StringIO(text))
    rows = [row for row in reader if row]
    if not rows or rows[0] != CSV_HEADER:
        raise ValueError("CSV 表头与冻结格式不一致")
    draws: list[Draw] = []
    for row in rows[1:]:
        if len(row) != 9:
            raise ValueError(f"CSV 行列数错误：{row}")
        issue, date, *nums = row
        if not issue.isdigit() or len(issue) != 5:
            raise ValueError(f"期号格式错误：{issue}")
        values = [int(x) for x in nums]
        front, back = tuple(values[:5]), tuple(values[5:])
        if not all(1 <= x <= 35 for x in front) or len(set(front)) != 5:
            raise ValueError(f"{issue} 前区号码非法：{front}")
        if not all(1 <= x <= 12 for x in back) or len(set(back)) != 2:
            raise ValueError(f"{issue} 后区号码非法：{back}")
        draws.append(Draw(issue=issue, date=date, front=front, back=back))
    issues = [d.issue for d in draws]
    if issues != sorted(issues) or len(set(issues)) != len(issues):
        raise ValueError("期号必须严格升序且不重复")
    return draws


def load_params(path: str | Path = DEFAULT_PARAMS) -> dict:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def window_for(draws: Sequence[Draw], target: str | None = None) -> tuple[list[Draw], str]:
    """返回目标期开奖前的连续 33 期窗口。

    target 为 None 时，目标期是已有数据之后的下一期；否则按目标期号定位，
    要求目标期之前至少有 33 期。
    """
    if target is None:
        if len(draws) < 33:
            raise ValueError("数据不足 33 期")
        return list(draws[-33:]), "NEXT"
    issues = [d.issue for d in draws]
    if target not in issues:
        raise ValueError(f"目标期 {target} 不在数据中")
    index = issues.index(target)
    if index < 33:
        raise ValueError(f"目标期 {target} 之前不足 33 期")
    return list(draws[index - 33 : index]), target
