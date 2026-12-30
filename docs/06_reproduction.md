# 06 复现与运行

## 环境

- Python 3.11 及以上；本包只使用标准库，无第三方依赖。
- 运行测试前不需要联网，不需要原始研究目录或私有数据。

## 回归测试

```bash
python -m unittest discover -s tests -v
```

21 项测试，约 1 分钟，覆盖：

- 冻结常量：动作矩阵、结构顺序与训练均值、后区结构库与累计数、495 池编号。
- 数据边界：2965 期、07001–26147、首期日期。
- 窗口与整组回代：33 期校验、签名路径与结构码、非法号码拒绝。
- 前区：9 个样本窗口（含 4 个空窗）与冻结实现逐字段一致；`plain9` / `center9` 关系。
- 后区：9 个样本窗口一致；1490 窗全历史汇总（1488 出号、2 空窗、346 结构命中）；H0 编号。
- 联合：756 展开、重叠公式、多池并集、命中格、18 格参考矩阵。
- 命令行：`back` 与 `joint` 子命令输出。
- 动态数据（`tests/test_live.py`，11 项离线测试）：合法/空/断期/错号/日期倒退/重复冲突拒绝、合并幂等、仓库内 live 文件校验。不联网。

## 命令行

```bash
# 前区
python -m qingshai front --target 26146
python -m qingshai front --target 26147      # 空窗：无合法路径

# 后区
python -m qingshai back --target 26146
python -m qingshai back --target 19083       # 无候选：targetStructure=null

# 联合
python -m qingshai joint --front "1 2 6 9 11 18 22 23 35" --back "1 3 6 8" \
  --draw-front "1 2 9 18 30" --draw-back "3 8"
python -m qingshai joint --front "1 2 6 9 11 18 22 23 35" --back "1 3 6 8" \
  --compare-front "1 2 3 4 5 10 11 12 13" --compare-back "1 2 5 6" --h0-index 0
```

`--target` 省略时表示数据之后下一期（用最后 33 期）；`--data` 与 `--params` 可替换为自定义路径。`front` 输出包含输入与参数文件 SHA-256，便于登记。

## 全历史复验

### 后区（快，约数秒）

```bash
python scripts/replay_back.py
```

预期汇总：`windows=1490, nonempty=1488, emptyIssues=["19083","21025"], structureHit=346`。

### 前区（慢，多进程约 20–40 分钟）

```bash
python scripts/replay_front.py --workers 8 --out replay_front.jsonl
```

每个窗口需枚举 324632 组五码并做启发式搜索，单核实测约 4.5 秒。12 核机器用 10 个进程约 30 分钟。结果可与冻结回放文件对照：

```bash
python scripts/replay_front.py --workers 8 --expect path/to/replay.jsonl
```

`--expect` 读取冻结回放的 `replay.jsonl`（每行一期，含 `P4.structure、path、cover、frontier、exact_search、active、one_size、plain9.pool、center9.pool`），逐期比较并输出不一致列表。冻结回放文件可在 Release 完整档案的 `R07` 或 V8.1 交接材料中找到。

`--limit N` 可只计算前 N 窗做快速检查。

## 参考实现与冻结实现的对应关系

`qingshai/` 是按冻结规则重写的 Python 参考实现，只依赖标准库，用于公开审计与二次开发。交付时已完成以下核对：

1. 9 个样本窗口（17001、17002、21150、22001、21046、22043、25002、26146、26147）与已验收实现逐字段一致：五档、各结构候选数、结构、路径、训练次数、合法五码数、活跃号、搜索类型、K、前沿、`plain9`、`center9`、中心分，以及后区 `N、target、four、maxC、cTies、maxT、finalTies`。
2. 后区 1490 窗全量汇总与公开结果一致（1488 出号、19083 与 21025 无候选、346 结构命中）。
3. 前区 1490 窗全量对照冻结 `replay.jsonl`：**1490/1490 逐期一致，0 处不一致**（12 核、10 进程耗时 1337 秒）。状态分布：完成 1486、无合法路径 4；精确搜索 15、启发式 1471；前沿累计 33181。对照项包括结构、路径、覆盖 K、前沿规模、搜索类型、活跃号、合法五码数、`plain9` 与 `center9`。空窗在冻结回放中省略 `active` 字段，脚本按 0 个活跃号等价处理。

## 数据格式

`data/draws_frozen.csv`：UTF-8（带 BOM），表头固定为

```text
期号,开奖日期,前区1,前区2,前区3,前区4,前区5,后区1,后区2
```

期号为 5 位字符串（保留前导零），日期 `YYYY-MM-DD`，号码为整数。读取时校验：期号严格升序不重复；前区 5 个互异 1–35；后区 2 个互异 1–12。格式不合法即报错，不做静默修补。

## 动态数据说明

冻结范围之外的新开奖不写入 `data/draws_frozen.csv`。若你要用本模型计算新一期，请自行维护独立动态数据副本，并核对官方来源、期号、日期、去重与历史前缀一致后再使用；不要用只含近期数据的小表替换完整历史表。
