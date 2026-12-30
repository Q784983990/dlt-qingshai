# 贡献指南

感谢你愿意一起研究。请先阅读 [docs/07_contribute.md](docs/07_contribute.md)。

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
