"""清筛冻结模型的回归测试。

运行：python -m unittest discover -s tests -v
"""

from __future__ import annotations

import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from qingshai import (  # noqa: E402
    ACTION,
    ACTION_ROWS,
    BACK_CODES,
    BACK_POOLS,
    BACK_TOTALS,
    FRONT_CODES,
    FRONT_MEANS,
    UNIFORM_MATRIX,
    Window,
    back,
    expand_pool,
    front,
    joint_hits,
    overlap,
)
from qingshai.back import h0_pool  # noqa: E402
from qingshai.data import load_draws, load_params, window_for  # noqa: E402
from qingshai.joint import UNIFORM_TOTAL, union_size  # noqa: E402

FIXTURE = json.loads((ROOT / "tests" / "fixtures" / "sample_windows.json").read_text(encoding="utf-8"))
DRAWS = load_draws()
PARAMS = load_params()
BY_ISSUE = {d.issue: i for i, d in enumerate(DRAWS)}


class TestConstants(unittest.TestCase):
    def test_action_matrix(self):
        self.assertEqual(ACTION_ROWS, ("14200", "31350", "24142", "55313", "05241"))
        self.assertEqual(len(ACTION), 5)
        self.assertEqual([row[0] for row in ACTION], [1, 3, 2, 5, 0])
        self.assertEqual([row[4] for row in ACTION], [0, 0, 2, 3, 1])

    def test_frozen_front(self):
        self.assertEqual(FRONT_CODES, (30110, 30020, 20111, 20201))
        self.assertEqual(PARAMS["codes"], list(FRONT_CODES))
        self.assertEqual(PARAMS["means"], list(FRONT_MEANS))
        self.assertEqual(len(PARAMS["lib"]), 4)

    def test_frozen_back(self):
        self.assertEqual(BACK_CODES, (45, 15, 13, 14))
        self.assertEqual(BACK_TOTALS, {45: 2277, 15: 11191, 13: 16298, 14: 15129})
        self.assertEqual(len(BACK_POOLS), 495)
        self.assertEqual(BACK_POOLS[0], (1, 2, 3, 4))
        self.assertEqual(BACK_POOLS[-1], (9, 10, 11, 12))
        self.assertEqual(len(set(BACK_POOLS)), 495)

    def test_data_boundary(self):
        self.assertEqual(len(DRAWS), 2965)
        self.assertEqual(DRAWS[0].issue, "07001")
        self.assertEqual(DRAWS[-1].issue, "26147")
        self.assertEqual(DRAWS[0].date, "2007-05-30")


class TestWindow(unittest.TestCase):
    def test_window_shape(self):
        window, _ = window_for(DRAWS, "17001")
        self.assertEqual(len(window), 33)
        self.assertEqual(window[0].issue, "16122")
        self.assertEqual(window[-1].issue, "16154")
        with self.assertRaises(ValueError):
            Window([(1, 2, 3, 4, 5)] * 32)

    def test_signature_is_whole_group(self):
        window, _ = window_for(DRAWS, "17001")
        w = Window([d.front for d in window])
        sig = w.add((7, 9, 20, 31, 33))
        self.assertEqual(sig.path, (0, 7, 17, 23, 24))
        self.assertEqual(sig.key, "0,7,17,23,24")
        self.assertEqual(sig.code, 20210)

    def test_invalid_numbers(self):
        window, _ = window_for(DRAWS, "17001")
        w = Window([d.front for d in window])
        with self.assertRaises(ValueError):
            w.add((0, 2, 3, 4, 5))
        with self.assertRaises(ValueError):
            w.add((1, 1, 2, 3, 4))


class TestFront(unittest.TestCase):
    def test_sample_windows_match_frozen(self):
        for issue, expected in FIXTURE.items():
            with self.subTest(issue=issue):
                window, _ = window_for(DRAWS, issue)
                res = front([d.front for d in window], PARAMS)
                ref = expected["front"]
                self.assertEqual([window[0].issue, window[-1].issue], expected["window"])
                for field in (
                    "bands",
                    "counts",
                    "structure",
                    "path",
                    "trainingCount",
                    "oneSize",
                    "active",
                    "exactSearch",
                    "center9",
                    "cover",
                    "frontier",
                    "centerScore",
                    "status",
                ):
                    self.assertEqual(res[field], ref.get(field), f"{issue} {field}")

    def test_plain9_is_lex_smallest_max_cover(self):
        window, _ = window_for(DRAWS, "17001")
        res = front([d.front for d in window], PARAMS)
        self.assertEqual(res["plain9"], [1, 2, 4, 6, 7, 10, 11, 12, 17])
        self.assertEqual(res["center9"], [1, 2, 4, 6, 10, 11, 12, 13, 34])
        self.assertLessEqual(res["plain9"], res["center9"])

    def test_empty_windows_are_reported_not_zero(self):
        for issue in ("21046", "22043", "25002", "26147"):
            with self.subTest(issue=issue):
                window, _ = window_for(DRAWS, issue)
                res = front([d.front for d in window], PARAMS)
                self.assertEqual(res["status"], "无合法路径")
                self.assertEqual(res["structure"], 20201)
                self.assertIsNone(res["path"])
                self.assertIsNone(res["center9"])
                self.assertIsNone(res["cover"])
                self.assertIsNone(res["frontier"])


class TestBack(unittest.TestCase):
    def test_sample_windows_match_frozen(self):
        for issue, expected in FIXTURE.items():
            with self.subTest(issue=issue):
                window, _ = window_for(DRAWS, issue)
                res = back([d.back for d in window], PARAMS)
                ref = expected["back"]
                self.assertEqual({str(k): v for k, v in res["N"].items()}, ref["N"])
                for field in ("target", "four", "maxC", "cTies", "maxT", "finalTies"):
                    self.assertEqual(res[field], ref.get(field), f"{issue} {field}")

    def test_full_history_aggregates(self):
        windows = nonempty = hits = 0
        empty = []
        for idx in range(BY_ISSUE["17001"], BY_ISSUE["26147"] + 1):
            window = DRAWS[idx - 33 : idx]
            res = back([d.back for d in window], PARAMS)
            windows += 1
            if res["target"] is None:
                empty.append(DRAWS[idx].issue)
                continue
            nonempty += 1
            actual = Window([d.back for d in window]).add(DRAWS[idx].back).code
            if actual == res["target"]:
                hits += 1
        self.assertEqual(windows, 1490)
        self.assertEqual(nonempty, 1488)
        self.assertEqual(empty, ["19083", "21025"])
        self.assertEqual(hits, 346)

    def test_h0_pool(self):
        self.assertEqual(h0_pool(0), [1, 2, 3, 4])
        self.assertEqual(h0_pool(494), [9, 10, 11, 12])
        with self.assertRaises(ValueError):
            h0_pool(495)


class TestJoint(unittest.TestCase):
    def test_expand_756(self):
        expanded = expand_pool([1, 2, 6, 9, 11, 18, 22, 23, 35], [1, 3, 6, 8])
        self.assertEqual(len(expanded), 756)
        self.assertEqual(len(set(expanded)), 756)
        self.assertEqual(len(expanded[0]), 7)

    def test_overlap_formula(self):
        a = ([1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4])
        b = ([1, 2, 3, 4, 5, 10, 11, 12, 13], [1, 2, 5, 6])
        # 共享 5 个前区、2 个后区：C(5,5)*C(2,2)=1
        self.assertEqual(overlap(*a, *b), 1)
        c = ([1, 2, 3, 4, 10, 11, 12, 13, 14], [1, 2, 3, 5])
        # 共享 4 个前区、3 个后区：C(4,5)=0
        self.assertEqual(overlap(*a, *c), 0)
        d = ([1, 2, 3, 4, 5, 6, 10, 11, 12], [1, 2, 3, 6])
        # 共享 6 个前区、3 个后区：C(6,5)*C(3,2)=18
        self.assertEqual(overlap(*a, *d), 18)

    def test_union_size(self):
        a = ([1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4])
        b = ([1, 2, 3, 4, 5, 10, 11, 12, 13], [1, 2, 5, 6])
        self.assertEqual(union_size([a]), 756)
        self.assertEqual(union_size([a, b]), 1512 - 1)

    def test_joint_hits(self):
        res = joint_hits(
            [1, 2, 6, 9, 11, 18, 22, 23, 35],
            [1, 3, 6, 8],
            [1, 2, 9, 18, 30],
            [3, 8],
        )
        self.assertEqual(res, {"X": 4, "Y": 2, "cell": 14})

    def test_uniform_matrix(self):
        self.assertEqual(len(UNIFORM_MATRIX), 6)
        self.assertTrue(all(len(row) == 3 for row in UNIFORM_MATRIX))
        self.assertEqual(sum(sum(row) for row in UNIFORM_MATRIX), UNIFORM_TOTAL)
        self.assertEqual(UNIFORM_MATRIX[0], (1841840, 2104960, 394680))
        self.assertEqual(UNIFORM_MATRIX[5][2], 756)


class TestCli(unittest.TestCase):
    def test_back_cli(self):
        out = subprocess.run(
            [sys.executable, "-m", "qingshai", "back", "--target", "26147"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        data = json.loads(out.stdout)
        self.assertEqual(data["targetStructure"], 15)
        self.assertEqual(data["four"], [1, 3, 8, 10])
        self.assertEqual(data["h0PoolCount"], 495)

    def test_joint_cli(self):
        out = subprocess.run(
            [
                sys.executable,
                "-m",
                "qingshai",
                "joint",
                "--front",
                "1 2 6 9 11 18 22 23 35",
                "--back",
                "1 3 6 8",
                "--draw-front",
                "1 2 9 18 30",
                "--draw-back",
                "3 8",
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        data = json.loads(out.stdout)
        self.assertEqual(data["expanded"], 756)
        self.assertEqual(data["hits"], {"X": 4, "Y": 2, "cell": 14})


if __name__ == "__main__":
    unittest.main()
