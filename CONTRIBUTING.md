# 贡献指南

感谢你愿意一起研究。请先阅读 [docs/07_contribute.md](docs/07_contribute.md)（研究方法）与 [docs/09_collaboration.md](docs/09_collaboration.md)（协作机制），再从 [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) 挑一个任务开始。

## 四条参与路径

- **数据协作**：每期新开奖核对并追加，或复核冻结数据。见 [data/live/README.md](data/live/README.md)，运行 `python scripts/update_live.py`（离线校验 `--check`），或用 Issue 模板「数据核对 / 新增开奖」。
- **独立复现**：跑测试与回放并提交「复现报告」Issue。
- **研究提案**：先用「研究提案 / 预登记」Issue 写清口径，确认后再运行、提 PR；编号从 R23 起。
- **代码与文档**：直接 PR，新模型放独立命名空间。

## 快速清单

- [ ] 没有修改冻结基线文件（`qingshai/tiers.py`、`front.py`、`back.py`、`data/draws_frozen.csv`、`data/frozen_params.json`）。
- [ ] 新模型放在独立版本或 `qingshai/experiments/` 下，并有自己的测试与设计文档。
- [ ] 先写预登记（指标、窗口、分母、对照、停止条件），再运行实验。
- [ ] 报告包含全期、早段、晚段、有效窗口、空窗与缺失，负结果如实保留。
- [ ] `python -m unittest discover -s tests -v` 全部通过。
- [ ] 没有提交个人登记、密钥、AppID、本机绝对路径或未公开数据。

## 提交信息

建议使用简短前缀：

- `model:` 新模型或新版本
- `experiment:` 预登记实验与结果
- `docs:` 文档
- `test:` 测试
- `fix:` 修复实现与冻结规则不一致的问题

## 问题与讨论

- 发现实现与文档 / 冻结结果不一致：请附期号、输入、期望输出与实际输出，以及最小复现命令。
- 想提出新方向：请先开 issue 说明假设与已有结论的关系，避免重复已封存的负结果。
