# 清筛 Qingshai

**超级大乐透前区九码、后区四码与联合组合数学的冻结研究模型。**

把一套完整的、可复现的彩票开奖历史研究整理成开源代码与文档：33 期滚动窗口 → 五档划分 → 整组回代动作 → 唯一结构 → 唯一路径 → 九码覆盖优化 → 后区四码规则 → 前九后四联合矩阵。任何人都可以复现、审计、提出新版本并追加自己的研究。

> **重要声明**
> 本项目是数学与统计研究项目，不是选号、荐号或投注工具。全部研究**没有发现可验证的预测优势**，多项预登记检验以负结果结束；历史统计只描述已经发生的样本，不能推断未来。彩票每期开奖相互独立，请理性对待，遵守所在地法律法规，未成年人不得购买彩票。

[English summary](#english-summary) · [快速开始](#快速开始) · [一起协作](#一起协作堆数据做研究) · [模型总览](#模型总览) · [研究结论](#历史复验与结论) · [如何追加研究](docs/07_contribute.md)

---

## 项目做什么

以中国体育彩票超级大乐透为对象，研究一个纯粹的结构问题：

> 给定开奖前 33 期，把 35 个前区号码分成五档，对全部 `C(35,5)=324632` 组五码做“移除最早一期 + 整组加入候选五码 + 重排全部号码”的整组回代，只根据每组五个号码自己的动作结构，能否定义并复现一个确定、可检验的九码池？后区四码和前后区联合命中又该如何严格描述？

项目冻结于 **第 26147 期**（历史范围 07001—26147），冻结规则与冻结数据不随新开奖改变。26148 起的新开奖由社区在 [`data/live/`](data/live/README.md) 中逐期追加、交叉核对，为后续研究积累连续、可追溯的公开样本；个人登记与预测不进入本仓库。

## 一起协作：堆数据、做研究

这个仓库的目标是成为**长期协作的公开研究底座**：数据一起堆、结果一起复现、题目一起做、负结果一起留。不需要先读完 22 轮研究，四种方式任选：

| 你能做的 | 需要编程 | 从哪里开始 |
|---|---|---|
| **数据协作**：每期开奖公布后核对并追加，或复核冻结数据有无错误 | 不需要 | [data/live/README.md](data/live/README.md)、`python scripts/update_live.py`、Issue 模板「数据核对 / 新增开奖」 |
| **独立复现**：在你自己的机器/语言上跑测试与回放，报告一致或不一致 | 一点点 | `python -m unittest discover -s tests -v`，Issue 模板「复现报告」 |
| **领题研究**：从公开问题清单挑一个，先预登记再跑结果 | 视题目 | [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md)，Issue 模板「研究提案 / 预登记」 |
| **代码与文档**：新实验、新语言实现、英文翻译、纠错 | 可以 | 直接提 PR，说明见 [docs/09_collaboration.md](docs/09_collaboration.md) |

数据分两层、互不污染：`data/draws_frozen.csv` 是研究基线（07001–26147，永不修改）；`data/live/draws_live.csv` 是动态追加层（26148 起，连续性/合法性/指纹每期校验）。研究编号从 R23 续排，预登记先合并、结果后提交，正结果与负结果同样收录。

## 仓库结构

```text
dlt-qingshai/
├─ qingshai/                 Python 参考实现（仅标准库，无第三方依赖）
│  ├─ tiers.py               五档、动作矩阵、33 期窗口、整组回代签名
│  ├─ front.py               前区 V8.1：P4 结构 → P0 路径 → M0 中心分决胜
│  ├─ back.py                后区 F1 规则四码 + H0 均匀随机参考池
│  ├─ joint.py               756 个基础组合、18 格联合矩阵、池间重叠
│  ├─ data.py                CSV 与冻结参数读取
│  └─ cli.py                 命令行入口
├─ data/
│  ├─ draws_frozen.csv       冻结开奖数据 07001–26147（2965 期，公开数据）
│  ├─ frozen_params.json     冻结训练参数：路径计数库、结构均值、后区累计数
│  └─ live/                  动态开奖追加层：26148 起，由社区逐期维护
├─ docs/                     规则、数学、结果、复现、贡献与协作指南（09）
├─ research/                 R01–R22 研究报告与关键结果（精简版）
├─ scripts/
│  ├─ replay_back.py         后区 1490 窗全历史复验
│  ├─ replay_front.py        前区 1490 窗全历史复验（多进程，耗时较长）
│  └─ update_live.py         动态开奖数据校验与追加（官方接口 / --check 离线）
├─ tests/                    21 项回归测试与样本窗口夹具
├─ OPEN_QUESTIONS.md         可以马上上手的协作任务清单
├─ CITATION.cff              引用信息
└─ LICENSE                   MIT
```

## 快速开始

要求 Python 3.11+，**不需要安装任何第三方库**。

```bash
# 1. 运行回归测试（约 1 分钟，包含 9 个样本窗口的前区全枚举）
python -m unittest discover -s tests -v

# 2. 前区：用 26114–26146 窗口计算目标期 26147（该期是历史空窗）
python -m qingshai front --target 26147

# 3. 前区：正常出号的一期
python -m qingshai front --target 26146

# 4. 后区 F1 规则四码
python -m qingshai back --target 26146

# 5. 联合组合数学：展开 756、计算命中与联合格
python -m qingshai joint --front "1 2 6 9 11 18 22 23 35" --back "1 3 6 8" \
  --draw-front "1 2 9 18 30" --draw-back "3 8"
```

省略 `--target` 表示计算数据之后下一期（使用最后 33 期）。`front` 输出完整的选型链：五档、各结构候选数、比值、选中结构、路径、训练次数、活跃号数、是否精确搜索、最高 K、前沿规模、`plain9`、`center9` 与中心分。

在 Python 中直接调用：

```python
from qingshai import front, back
from qingshai.data import load_draws, load_params, window_for

draws = load_draws()
params = load_params()
window, target = window_for(draws, "26146")
result = front([d.front for d in window], params)
print(result["structure"], result["center9"], result["cover"], result["frontier"])
```

## 模型总览

| 层 | 规则 | 输出 |
|---|---|---|
| 数据窗口 | 目标期之前连续 33 期，按期号升序 | 33 期窗口与输入指纹 |
| 前区 P4 | 全枚举 324632 组五码整组回代；按四种结构候选数 ÷ 冻结训练均值取最大 | 唯一结构（30110 / 30020 / 20111 / 20201） |
| 前区 P0 | 只保留选中结构下训练期出现过且当期有候选的路径；取训练次数最高 | 唯一完整路径（五个角色码） |
| 前区 K | 对路径全部合法五码集合 C 与活跃号并集 U，选 9 元池 S 最大化 `K(S)` | 最高覆盖 K 与并列前沿 |
| 前区 M0 | 只在最高 K 前沿内最大化九码中心分总和，再取字典序最小 | `center9`（同时给出 `plain9` 对照） |
| 后区 F1 | 结构库 45/15/13/14；候选对数 ÷ 训练均值选结构；495 个四码池按最大 C、最大 T、字典序 | 规则四码池（历史回放对照） |
| 后区 H0 | 495 个四码池等概率随机抽取一个 | 冻结随机参考，不宣称优势 |
| 联合 | 前九展开 126 组，后四展开 6 组，共 756 个基础组合 | 18 格矩阵 `3X+Y`（0–17） |

关键数学口径：

- 前区五档每档 7 个，后区五档容量 2/3/2/3/2；频次降序、同频小号优先；均档按 `|n×频次 − 33×每期号码数|` 取最近者，而不是把排名连续切五份。
- 动作矩阵（行旧档、列新档）：`1 保持、2 变档、3 进档、4 退档、5 跨档`；`0` 为未定义转换，遇到即报错，不当作保持。
- 结构是五类动作数量的五位字符串；路径是五个角色码 `5×旧档+新档` 的升序多重集。
- 活跃号 9–13 个时精确枚举全部九元组；超过 13 个时按冻结的种子 + 贪心补号 + 单号交换启发式搜索。启发式结果不称为全局最优。
- 空窗（无结构 / 无合法路径 / 活跃号不足）不补号、不换路径、不改选结构；空窗的前区命中与联合格记为缺失，**不计作零命中**。
- 后区 H0 的解析期望（均值 2/3、完整中 2 为 1/11）是数学参考，不是真实后区命中。

详见 [docs/01_overview.md](docs/01_overview.md)。

## 历史复验与结论

以下数字均来自冻结历史回放（`HISTORICAL_REPLAY`），是已发生样本的描述，不是未来验证。

**前区 P4（17001–26147，1490 期）**

| 指标 | 结果 |
|---|---|
| 有效九码 / 空窗 | 1486 / 4（21046、22043、25002、26147，均选 20201 但无训练库匹配路径） |
| 结构命中 / 均匀参考期望 | 138 / 118.15 |
| 实开属于训练库任一完整路径 | 92 期 |
| 指定路径命中 / 参考期望 | 11 / 3.75 |
| `plain9` 累计命中 / 均值 | 1965 / 1.3223（均匀九码均值 45/35≈1.2857） |
| `center9` 累计命中 / 均值 | 1995 / 1.3425 |
| `center9` 减 `plain9` | +0.0202，近似 95% 区间 [−0.0201, +0.0605] |
| 精确搜索 / 启发式搜索窗口 | 15 / 1471 |

**后区 F1 与 H0（17001–26147，1490 期）**

| 指标 | 结果 |
|---|---|
| 可出号 / 无候选 | 1488 / 2（19083、21025，不补号） |
| 实开二码落入选中结构 | 346 期（按候选对数/66 的期望 358.848，效率约 0.964） |
| R21 F1 完整中 2 | 125 期；H0 期望 135.27273 期 |
| H0 单池解析分布 | 命中 0/1/2 的池数 210/240/45；均值 2/3；至少一中 38/66；完整二中 1/11 |

**联合组合数学（R20）**

- 一个前九后四池展开为 `C(9,5)×C(4,2)=126×6=756` 个互异基础组合。
- 实际命中只产生一个联合格 `3X+Y`（0–17），756 个展开位置不是 756 次观察。
- 两池共享 a 个前区号、b 个后区号时，基础组合交集为 `C(a,5)×C(b,2)`。
- 独立均匀参考的 18 格计数总和为 `C(35,5)×C(12,2)=21425712`，见 [docs/04_joint_matrix.md](docs/04_joint_matrix.md)。

**参考实现复验**

- 后区 1490 窗全量复验：1488 出号、2 期无候选、346 期实开落入选中结构，与冻结记录一致。
- 前区 1490 窗全量对照冻结回放：1490/1490 逐期一致、0 处不一致（完成 1486、无合法路径 4；精确搜索 15、启发式 1471；前沿累计 33181）。
- 回归测试 21 项全部通过；详见 [docs/06_reproduction.md](docs/06_reproduction.md)。

**已确认的负结果**

- 预登记筛选 F1–F5 在验证段全部无效；覆盖率排名、路径匹配等二次筛选没有可复现的样本外优势。
- 后区 R19 的 371 项检验无一通过 Holm 校正；R21 的 F1 结构覆盖规则四码池未通过预登记统计标准。
- 结构选型（P4）在冻结验证段有弱正向偏离（138/118.1），但训练段与验证段不一致、且经不起多重比较与样本外稳定性的要求，不能作为预测依据。
- 后区结构、路径与 F1 覆盖筛选路线已停止，H0 保留为冻结随机参考；前后区研究成果的软件化不带来数学预测优势。

完整讨论见 [docs/05_results_and_limits.md](docs/05_results_and_limits.md)。

## 如何追加研究

欢迎在**不修改冻结基线**的前提下追加新模型、新对照与新验证：

1. 新想法使用新的版本号或独立命名空间（例如 `qingshai/experiments/` 或独立仓库分支），不要改 `tiers.py`、`front.py`、`back.py` 的冻结规则。
2. 先写研究计划与预登记（指标、窗口、分母、排除项、停止条件），再运行；不要看到结果后修改口径。
3. 新模型必须与冻结基线在同一窗口上配对比较，并报告全期、早段、晚段及缺失样本。
4. 区分 `ACTUAL_PRESEALED`（开奖前封存）、`HISTORICAL_REPLAY`（历史回放）、`THEORETICAL`（数学参考）、`CONDITIONAL_EXPECTATION`（条件期望）、`MISSING`（缺失）。
5. 新增测试证明你的改动没有改变冻结输出；`python -m unittest discover -s tests` 必须保持通过。

详细流程见 [docs/07_contribute.md](docs/07_contribute.md)；协作机制、数据追加与编号署名见 [docs/09_collaboration.md](docs/09_collaboration.md)；具体可领的任务见 [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md)。

## 完整研究档案

R01–R22 的完整原始档案（含逐期中间结果、审计日志与压缩包，约 350 MB）不在 Git 历史中，而是作为 GitHub Release 附件发布。仓库内 `research/` 保留了各轮研究报告、关键汇总 JSON 与主要脚本，便于直接阅读。

## 引用

如果本项目对你的研究有帮助，请引用：

```bibtex
@software{qingshai2026,
  author = {Q784983990},
  title = {Qingshai: Frozen Models for Super Lotto Front-9, Back-4 and Joint Combinatorics},
  year = {2026},
  version = {1.0.0},
  url = {https://github.com/Q784983990/dlt-qingshai}
}
```

也可使用仓库内的 `CITATION.cff`。

## 许可

代码与文档采用 [MIT License](LICENSE)。开奖数据来自公开渠道，仅作研究复现使用；本项目与彩票发行机构无关。

---

## English summary

**Qingshai** is an open, reproducible research codebase for the Chinese Super Lotto (front 5 of 35, back 2 of 12). It freezes a complete rule chain — 33-draw rolling window, five frequency tiers, whole-group substitution actions, unique structure selection (P4), unique path selection (P0), coverage-optimized 9-number pools with center-score tie-breaking (M0), a structural coverage rule for 4-number back pools (F1), a uniform random reference (H0), and the joint 9×4 combinatorial matrix (756 base combinations, 18 cells `3X+Y`).

The project is **research only**. No validated predictive advantage was found; most pre-registered tests ended in negative results. Historical statistics describe past samples only. It is not a betting or number-picking tool. The frozen baseline covers draws 07001–26147; draws from 26148 onward are appended by the community in `data/live/draws_live.csv` (validated by `scripts/update_live.py`), while personal registrations and predictions are never included.

**Contributions welcome** — data checks and new-draw submissions, independent replications, pre-registered research proposals, and translations. See [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) for ready-to-claim tasks and [docs/09_collaboration.md](docs/09_collaboration.md) for the collaboration protocol (frozen baseline is never modified; pre-register first, report negative results too).

Start with `python -m unittest discover -s tests -v`, then `python -m qingshai front --target 26146`. See [docs](docs/) for the full model specification, results, limitations and contribution guide.
