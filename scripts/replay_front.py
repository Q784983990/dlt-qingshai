"""前区 P4→P0→M0 全历史复验（17001–26147，1490 窗，计算量较大）。

用法：
  python scripts/replay_front.py --workers 8 --out replay_front.jsonl
  python scripts/replay_front.py --workers 8 --expect path/to/replay.jsonl
"""

from __future__ import annotations

import argparse
import json
import multiprocessing as mp
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from qingshai.data import DEFAULT_CSV, DEFAULT_PARAMS, load_draws, load_params  # noqa: E402
from qingshai.front import front  # noqa: E402

_DRAWS = None
_PARAMS = None


def _init(data_path: str, params_path: str) -> None:
    global _DRAWS, _PARAMS
    _DRAWS = load_draws(data_path)
    _PARAMS = load_params(params_path)


def _work(idx: int) -> dict:
    window = _DRAWS[idx - 33 : idx]
    res = front([d.front for d in window], _PARAMS)
    return {
        "issue": _DRAWS[idx].issue,
        "structure": res["structure"],
        "counts": res["counts"],
        "path": res["path"],
        "cover": res["cover"],
        "frontier": res["frontier"],
        "exactSearch": res["exactSearch"],
        "active": res["active"],
        "oneSize": res["oneSize"],
        "plain9": res["plain9"],
        "center9": res["center9"],
        "centerScore": res["centerScore"],
        "status": res["status"],
    }


def compare(rows: list[dict], expect_path: str) -> dict:
    expected = {
        json.loads(line)["issue"]: json.loads(line)
        for line in Path(expect_path).read_text(encoding="utf-8").splitlines()
        if line.strip()
    }
    bad = []
    for r in rows:
        e = expected.get(r["issue"])
        if e is None:
            bad.append({"issue": r["issue"], "reason": "missing in expected"})
            continue
        p4 = e["P4"]
        # 冻结 replay.jsonl 对空窗省略 active（等价于 0 个活跃号），其余字段缺失按 None 比较。
        exp_active = p4.get("active", 0 if p4.get("path") is None else None)
        checks = {
            "structure": r["structure"] == p4.get("structure"),
            "path": r["path"] == p4.get("path"),
            "cover": r["cover"] == p4.get("cover"),
            "frontier": r["frontier"] == p4.get("frontier"),
            "exactSearch": r["exactSearch"] == p4.get("exact_search"),
            "active": r["active"] == exp_active,
            "oneSize": r["oneSize"] == p4.get("one_size"),
            "plain9": (r["plain9"] or None)
            == ((p4.get("plain9") or {}).get("pool") if p4.get("plain9") else None),
            "center9": (r["center9"] or None)
            == ((p4.get("center9") or {}).get("pool") if p4.get("center9") else None),
        }
        failed = [k for k, v in checks.items() if not v]
        if failed:
            bad.append({"issue": r["issue"], "failed": failed})
    return {"expected": len(expected), "compared": len(rows), "mismatches": bad}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(DEFAULT_CSV))
    ap.add_argument("--params", default=str(DEFAULT_PARAMS))
    ap.add_argument("--start", default="17001")
    ap.add_argument("--end", default="26147")
    ap.add_argument("--workers", type=int, default=max(1, (mp.cpu_count() or 2) - 2))
    ap.add_argument("--limit", type=int, default=0, help="只算前 N 窗（调试用）")
    ap.add_argument("--out")
    ap.add_argument("--expect", help="与冻结 replay.jsonl 对照")
    args = ap.parse_args()

    draws = load_draws(args.data)
    issues = [d.issue for d in draws]
    idxs = list(range(issues.index(args.start), issues.index(args.end) + 1))
    if args.limit:
        idxs = idxs[: args.limit]
    t0 = time.time()
    with mp.Pool(args.workers, initializer=_init, initargs=(args.data, args.params)) as pool:
        rows = []
        for i, row in enumerate(pool.imap(_work, idxs, chunksize=1), 1):
            rows.append(row)
            if i % 25 == 0 or i == len(idxs):
                print(f"{i}/{len(idxs)} {time.time() - t0:.0f}s", file=sys.stderr, flush=True)
    if args.out:
        Path(args.out).write_text(
            "\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n",
            encoding="utf-8",
        )
    summary = {"windows": len(rows), "seconds": round(time.time() - t0, 1)}
    if args.expect:
        summary["comparison"] = compare(rows, args.expect)
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
