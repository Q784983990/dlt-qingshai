"""命令行入口：python -m qingshai <front|back|joint>。"""

from __future__ import annotations

import argparse
import json
import sys

from . import __version__
from .back import POOLS, back, h0_pool
from .data import DEFAULT_CSV, DEFAULT_PARAMS, load_draws, load_params, window_for
from .front import front
from .joint import UNIFORM_MATRIX, UNIFORM_TOTAL, expand_pool, joint_hits, overlap


def fmt(nums) -> str:
    return " ".join(f"{int(x):02d}" for x in nums)


def parse_nums(text: str) -> list[int]:
    cleaned = text.replace(",", " ").replace("，", " ").split()
    return [int(x) for x in cleaned]


def cmd_front(args) -> int:
    draws = load_draws(args.data)
    params = load_params(args.params)
    window, target = window_for(draws, args.target)
    result = front([d.front for d in window], params)
    out = {
        "model": f"qingshai {__version__} front V8.1 / P4 -> P0 -> M0",
        "target": target,
        "window": [window[0].issue, window[-1].issue],
        "windowIssues": [d.issue for d in window],
        "inputSha256": __import__("hashlib").sha256(open(args.data, "rb").read()).hexdigest(),
        "paramsSha256": __import__("hashlib").sha256(open(args.params, "rb").read()).hexdigest(),
        **result,
    }
    if result["center9"]:
        out["center9Text"] = fmt(result["center9"])
        out["plain9Text"] = fmt(result["plain9"])
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


def cmd_back(args) -> int:
    draws = load_draws(args.data)
    params = load_params(args.params)
    window, target = window_for(draws, args.target)
    result = back([d.back for d in window], params)
    out = {
        "model": f"qingshai {__version__} back F1 (structure coverage rule)",
        "target": target,
        "window": [window[0].issue, window[-1].issue],
        "windowIssues": [d.issue for d in window],
        "N": {str(k): v for k, v in result["N"].items()},
        "R": result["R"],
        "targetStructure": result["target"],
        "four": result["four"],
        "fourText": fmt(result["four"]) if result["four"] else None,
        "maxC": result["maxC"],
        "cTies": result["cTies"],
        "maxT": result["maxT"],
        "finalTies": result["finalTies"],
        "h0Note": "H0 为 495 个四码池的等概率参考，与 F1 规则样本分开记录；本命令不生成随机数。",
        "h0PoolCount": len(POOLS),
    }
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


def cmd_joint(args) -> int:
    f9 = parse_nums(args.front)
    b4 = parse_nums(args.back)
    expanded = expand_pool(f9, b4)
    out = {
        "front9": fmt(sorted(f9)),
        "back4": fmt(sorted(b4)),
        "expanded": len(expanded),
        "uniformTotal": UNIFORM_TOTAL,
        "uniformMatrix": [list(row) for row in UNIFORM_MATRIX],
    }
    if args.draw_front and args.draw_back:
        out["hits"] = joint_hits(f9, b4, parse_nums(args.draw_front), parse_nums(args.draw_back))
    if args.compare_front and args.compare_back:
        out["overlap"] = overlap(
            f9, b4, parse_nums(args.compare_front), parse_nums(args.compare_back)
        )
    if args.h0_index is not None:
        out["h0Pool"] = fmt(h0_pool(args.h0_index))
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="qingshai",
        description="清筛：超级大乐透前区九码、后区四码与联合组合数学的冻结研究模型。",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--data", default=str(DEFAULT_CSV), help="开奖 CSV（冻结格式）")
    common.add_argument("--params", default=str(DEFAULT_PARAMS), help="冻结参数 JSON")
    common.add_argument(
        "--target",
        default=None,
        help="目标期号（用其之前 33 期）；省略时表示数据之后下一期",
    )

    p_front = sub.add_parser("front", parents=[common], help="前区 P4→P0→M0")
    p_front.set_defaults(func=cmd_front)

    p_back = sub.add_parser("back", parents=[common], help="后区 F1 规则四码")
    p_back.set_defaults(func=cmd_back)

    p_joint = sub.add_parser("joint", help="联合组合数学：展开、命中与重叠")
    p_joint.add_argument("--front", required=True, help="前区九码，如 '1 2 3 4 5 6 7 8 9'")
    p_joint.add_argument("--back", required=True, help="后区四码，如 '1 2 3 4'")
    p_joint.add_argument("--draw-front", help="实际开奖前区五码（可选）")
    p_joint.add_argument("--draw-back", help="实际开奖后区二码（可选）")
    p_joint.add_argument("--compare-front", help="另一池前区九码（可选，用于算重叠）")
    p_joint.add_argument("--compare-back", help="另一池后区四码（可选）")
    p_joint.add_argument("--h0-index", type=int, help="H0 字典序编号 0–494（可选）")
    p_joint.set_defaults(func=cmd_joint)
    return parser


def main(argv=None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
