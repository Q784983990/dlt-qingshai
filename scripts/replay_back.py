"""后区 F1 全历史复验（17001–26147，1490 窗）。

用法：python scripts/replay_back.py [--data PATH] [--out PATH]
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from qingshai.back import back  # noqa: E402
from qingshai.data import DEFAULT_CSV, DEFAULT_PARAMS, load_draws, load_params  # noqa: E402
from qingshai.tiers import Window  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(DEFAULT_CSV))
    ap.add_argument("--params", default=str(DEFAULT_PARAMS))
    ap.add_argument("--start", default="17001")
    ap.add_argument("--end", default="26147")
    ap.add_argument("--out")
    args = ap.parse_args()

    draws = load_draws(args.data)
    params = load_params(args.params)
    issues = [d.issue for d in draws]
    start, end = issues.index(args.start), issues.index(args.end)
    rows = []
    for idx in range(start, end + 1):
        window = draws[idx - 33 : idx]
        res = back([d.back for d in window], params)
        actual_code = Window([d.back for d in window]).add(draws[idx].back).code
        rows.append(
            {
                "issue": draws[idx].issue,
                "target": res["target"],
                "four": res["four"],
                "maxC": res["maxC"],
                "cTies": res["cTies"],
                "maxT": res["maxT"],
                "finalTies": res["finalTies"],
                "structureHit": res["target"] is not None and res["target"] == actual_code,
                "actualCode": actual_code,
            }
        )
    nonempty = [r for r in rows if r["target"] is not None]
    empty = [r["issue"] for r in rows if r["target"] is None]
    summary = {
        "windows": len(rows),
        "nonempty": len(nonempty),
        "emptyIssues": empty,
        "structureHit": sum(1 for r in nonempty if r["structureHit"]),
        "targetDistribution": dict(sorted(Counter(r["target"] for r in nonempty).items())),
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if args.out:
        Path(args.out).write_text(
            "\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n",
            encoding="utf-8",
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
