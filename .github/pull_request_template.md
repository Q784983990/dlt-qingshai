# 合并前请确认

- [ ] 未修改冻结基线：`qingshai/tiers.py`、`qingshai/front.py`、`qingshai/back.py`、`qingshai/data.py` 的读取口径、`data/draws_frozen.csv`、`data/frozen_params.json`、`tests/fixtures/sample_windows.json`。
- [ ] `python -m unittest discover -s tests -v` 全部通过（请在描述里贴结果）。
- [ ] 若为数据更新：运行过 `python scripts/update_live.py`（或 `--check`），并附官方来源链接与脚本输出。
- [ ] 若为新研究：关联预登记 Issue，结果放在新的 `research/Rxx_*/` 目录，同时报告全期/早段/晚段、有效窗口、空窗与缺失，负结果照实写。
- [ ] 若为新模型：放在独立命名空间并附设计文档，不改变原模型输出。
- [ ] 没有包含个人登记、预测记录、密钥、AppID、真实邮箱或本机绝对路径。

## 改动说明

（做了什么、为什么，如何验证）
