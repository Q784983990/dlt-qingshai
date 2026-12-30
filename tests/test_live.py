"""动态数据脚本 scripts/update_live.py 的离线单元测试（不联网）。"""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import update_live as ul  # noqa: E402


def row(issue, date, front, back):
    return {"issue": issue, "date": date, "front": list(front), "back": list(back)}


FROZEN_TAIL = [
    row("26146", "2026-12-21", (2, 11, 15, 21, 25), (2, 12)),
    row("26147", "2026-12-23", (2, 17, 18, 23, 32), (5, 12)),
]
GOOD = [
    row("26148", "2026-12-26", (4, 10, 23, 28, 33), (4, 9)),
    row("26149", "2026-12-28", (1, 15, 18, 23, 33), (6, 7)),
]


class LiveDataTest(unittest.TestCase):
    def test_valid_live_passes(self):
        ul.validate_live(FROZEN_TAIL, GOOD)

    def test_empty_live_passes(self):
        ul.validate_live(FROZEN_TAIL, [])

    def test_gap_rejected(self):
        bad = [GOOD[0], row("26150", "2026-12-30", (1, 2, 3, 4, 5), (1, 2))]
        with self.assertRaisesRegex(ValueError, "不连续"):
            ul.validate_live(FROZEN_TAIL, bad)

    def test_live_must_start_after_frozen(self):
        bad = [GOOD[1]]
        with self.assertRaisesRegex(ValueError, "不连续"):
            ul.validate_live(FROZEN_TAIL, bad)

    def test_date_must_increase(self):
        bad = [GOOD[0], row("26149", "2026-12-26", (1, 15, 18, 23, 33), (6, 7))]
        with self.assertRaisesRegex(ValueError, "日期未递增"):
            ul.validate_live(FROZEN_TAIL, bad)

    def test_bad_front_rejected(self):
        for front in [(1, 2, 3, 4, 36), (1, 2, 3, 4, 4), (5, 4, 3, 2, 1), (1, 2, 3, 4)]:
            bad = [row("26148", "2026-12-26", front, (4, 9))]
            with self.assertRaises(ValueError):
                ul.validate_live(FROZEN_TAIL, bad)

    def test_bad_back_rejected(self):
        for back in [(0, 9), (4, 13), (4, 4), (9, 4)]:
            bad = [row("26148", "2026-12-26", (4, 10, 23, 28, 33), back)]
            with self.assertRaises(ValueError):
                ul.validate_live(FROZEN_TAIL, bad)

    def test_bad_issue_or_date_rejected(self):
        with self.assertRaises(ValueError):
            ul.validate_live(FROZEN_TAIL, [row("2614", "2026-12-26", (4, 10, 23, 28, 33), (4, 9))])
        with self.assertRaises(ValueError):
            ul.validate_live(FROZEN_TAIL, [row("26148", "2026-13-40", (4, 10, 23, 28, 33), (4, 9))])

    def test_merge_ignores_frozen_rows_and_is_idempotent(self):
        merged, added = ul.merge_rows(GOOD, FROZEN_TAIL + GOOD, "26147")
        self.assertEqual(added, 0)
        self.assertEqual(merged, GOOD)

    def test_merge_appends_new_and_rejects_conflict(self):
        new = row("26150", "2026-12-30", (1, 2, 3, 4, 5), (1, 2))
        merged, added = ul.merge_rows(GOOD, [new], "26147")
        self.assertEqual(added, 1)
        self.assertEqual([r["issue"] for r in merged], ["26148", "26149", "26150"])
        conflict = dict(new, back=[3, 4])
        with self.assertRaisesRegex(ValueError, "不同内容"):
            ul.merge_rows(merged, [conflict], "26147")

    def test_repo_live_file_is_valid(self):
        frozen = ul.read_rows(ul.FROZEN)
        self.assertEqual(frozen[-1]["issue"], "26147")
        live = ul.read_rows(ul.LIVE)
        ul.validate_live(frozen, live)
        self.assertGreaterEqual(len(live), 1)


if __name__ == "__main__":
    unittest.main()
