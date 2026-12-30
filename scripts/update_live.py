"""动态开奖数据维护：把冻结范围（<=26147）之后的新开奖追加到 data/live/draws_live.csv。

设计原则
- 冻结数据 data/draws_frozen.csv 永不修改；动态数据独立存放、独立校验。
- 只追加冻结最后一期之后的连续期号；不跳期、不重复、不覆盖已有不同内容。
- 默认从中国体彩网官方接口拉取；离线可用 --check 只校验现有文件。

用法
    python scripts/update_live.py            # 拉取官方最新开奖并追加（幂等）
    python scripts/update_live.py --check    # 不联网，只校验现有 live 文件并打印指纹
    python scripts/update_live.py --count 30 # 指定拉取期数
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import hashlib
import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FROZEN = ROOT / "data" / "draws_frozen.csv"
LIVE = ROOT / "data" / "live" / "draws_live.csv"

HEADER = ["期号", "开奖日期", "前区1", "前区2", "前区3", "前区4", "前区5", "后区1", "后区2"]

API = (
    "https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry"
    "?gameNo=85&provinceId=0&pageSize={n}&isVerify=0&pageNo=1"
)
API_HEADERS = {"Referer": "https://www.sporttery.cn/", "User-Agent": "Mozilla/5.0"}


def read_rows(path: Path) -> list[dict]:
    """读取同格式 CSV，返回 [{issue,date,front,back}]，表头不符即报错。"""
    text = Path(path).read_text(encoding="utf-8-sig")
    reader = csv.reader(text.splitlines())
    rows = list(reader)
    if not rows or rows[0] != HEADER:
        raise ValueError(f"{path} 表头与约定不一致")
    out = []
    for line in rows[1:]:
        if not line:
            continue
        if len(line) != len(HEADER):
            raise ValueError(f"{path} 行列数错误：{line}")
        issue, date = line[0].strip(), line[1].strip()
        nums = [int(x) for x in line[2:]]
        out.append({"issue": issue, "date": date, "front": nums[:5], "back": nums[5:]})
    return out


def check_row(row: dict) -> None:
    """单行格式与取值校验：期号 5 位、日期合法、前区 5 个升序互异 1–35、后区 2 个升序互异 1–12。"""
    issue = row["issue"]
    if len(issue) != 5 or not issue.isdigit():
        raise ValueError(f"期号格式错误：{issue!r}")
    try:
        dt.date.fromisoformat(row["date"])
    except ValueError:
        raise ValueError(f"开奖日期非法：{issue} {row['date']!r}") from None
    front, back = row["front"], row["back"]
    if len(front) != 5 or len(set(front)) != 5 or front != sorted(front) or not all(1 <= x <= 35 for x in front):
        raise ValueError(f"前区号码非法：{issue} {front}")
    if len(back) != 2 or len(set(back)) != 2 or back != sorted(back) or not all(1 <= x <= 12 for x in back):
        raise ValueError(f"后区号码非法：{issue} {back}")


def validate_live(frozen: list[dict], live: list[dict]) -> None:
    """校验 live 是否为冻结段之后连续、递增、合法的期次。空 live 合法。"""
    if not frozen:
        raise ValueError("冻结数据为空")
    for row in frozen:
        check_row(row)
    expected = int(frozen[-1]["issue"]) + 1
    prev_date = dt.date.fromisoformat(frozen[-1]["date"])
    for row in live:
        check_row(row)
        if int(row["issue"]) != expected:
            raise ValueError(f"期号不连续：期望 {expected:05d}，实际 {row['issue']}")
        date = dt.date.fromisoformat(row["date"])
        if date <= prev_date:
            raise ValueError(f"开奖日期未递增：{row['issue']} {row['date']}")
        expected += 1
        prev_date = date


def freeze_boundary(frozen: list[dict]) -> str:
    for row in frozen:
        check_row(row)
    return frozen[-1]["issue"]


def merge_rows(live: list[dict], fetched: list[dict], frozen_last: str) -> tuple[list[dict], int]:
    """把官方拉取结果并入 live：忽略 <= 冻结末期的期次；同期内容一致则跳过，不一致则报错。"""
    by_issue = {row["issue"]: row for row in live}
    added = 0
    for row in fetched:
        if row["issue"] <= frozen_last:
            continue
        old = by_issue.get(row["issue"])
        if old is not None:
            if old != row:
                raise ValueError(f"期号 {row['issue']} 已有不同内容：现有 {old}，拉取 {row}")
            continue
        by_issue[row["issue"]] = row
        added += 1
    return [by_issue[k] for k in sorted(by_issue)], added


def fetch(count: int = 30) -> list[dict]:
    """从中国体彩网官方接口拉取最近 count 期开奖。"""
    req = urllib.request.Request(API.format(n=count), headers=API_HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.load(resp)
    if not data.get("success"):
        raise RuntimeError(data.get("errorMessage", "接口返回失败"))
    rows = []
    for item in data["value"]["list"]:
        nums = [int(x) for x in item["lotteryDrawResult"].split()]
        if len(nums) != 7:
            continue
        rows.append(
            {
                "issue": str(item["lotteryDrawNum"]),
                "date": str(item["lotteryDrawTime"]),
                "front": nums[:5],
                "back": nums[5:],
            }
        )
    return sorted(rows, key=lambda r: r["issue"])


def render(rows: list[dict]) -> bytes:
    buf = [",".join(HEADER)]
    for row in rows:
        buf.append(",".join([row["issue"], row["date"], *map(str, row["front"]), *map(str, row["back"])]))
    return ("\ufeff" + "\n".join(buf) + "\n").encode("utf-8")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true", help="不联网，只校验现有 live 文件")
    ap.add_argument("--count", type=int, default=30, help="拉取官方最近多少期（默认 30）")
    args = ap.parse_args(argv)

    frozen = read_rows(FROZEN)
    frozen_last = freeze_boundary(frozen)
    live = read_rows(LIVE) if LIVE.exists() else []

    added = 0
    if not args.check:
        try:
            fetched = fetch(args.count)
        except Exception as exc:  # 网络或接口失败时明确报错，不静默跳过
            print(f"官方接口拉取失败：{exc}", file=sys.stderr)
            print("未修改任何文件。可稍后重试，或用 --check 只做离线校验。", file=sys.stderr)
            return 2
        live, added = merge_rows(live, fetched, frozen_last)

    validate_live(frozen, live)

    data = render(live)
    if not LIVE.exists() or LIVE.read_bytes() != data:
        LIVE.parent.mkdir(parents=True, exist_ok=True)
        LIVE.write_bytes(data)

    digest = hashlib.sha256(data).hexdigest()
    print(f"冻结末期：{frozen_last}（{len(frozen)} 期）")
    if live:
        print(f"动态数据：{len(live)} 期，{live[0]['issue']}–{live[-1]['issue']}，本次新增 {added} 期")
    else:
        print("动态数据：0 期")
    print(f"draws_live.csv SHA-256：{digest}")
    print("校验通过：连续、递增、合法。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
