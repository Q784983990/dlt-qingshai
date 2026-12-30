"""清筛（Qingshai）——超级大乐透前区九码、后区四码与联合组合数学的开源研究模型。

本包只实现已经冻结并完成历史复验的规则，不提供预测或投注建议。
"""

__version__ = "1.0.0"

from .tiers import (
    ACTION,
    ACTION_ROWS,
    BACK_CODES,
    BACK_TOTALS,
    FRONT_CODES,
    FRONT_MEANS,
    TRAIN_WINDOWS,
    Signature,
    Window,
)
from .front import front
from .back import back, POOLS as BACK_POOLS
from .joint import expand_pool, overlap, joint_hits, UNIFORM_MATRIX

__all__ = [
    "__version__",
    "ACTION",
    "ACTION_ROWS",
    "BACK_CODES",
    "BACK_TOTALS",
    "FRONT_CODES",
    "FRONT_MEANS",
    "TRAIN_WINDOWS",
    "Signature",
    "Window",
    "front",
    "back",
    "BACK_POOLS",
    "expand_pool",
    "overlap",
    "joint_hits",
    "UNIFORM_MATRIX",
]
