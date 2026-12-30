const {save,fs,path,dir,eq,assert}=require('./base')
module.exports=(x,results,normal)=>{
 let B=x.block_bootstrap,R=x.conditional_reference.segments,T=x.exploratory_tests,rare=B.early.condS5,miss=x.density_relation.missed
 let categories={A:'全期 D 主检验，两种参考单列，不计入 Holm 族',B:'探索性关联，未通过多重校正',C:'开奖后选组，原始差距受选择影响',D:'全中机会样本稀少或重采样退化，仅作描述'}
 let primary=[{id:'all.block.D',grade:'A',p:B.all.D.mean.p,point:B.all.D.mean.point,ci95:B.all.D.mean.ci95},{id:'all.sim.D',grade:'A',p:R.all.D.twoSided,point:R.all.D.observedMean,reference95:R.all.D.reference95}]
 let exploratory=T.map(t=>{
 let [g,mode,k]=t.id.split('.'),q=mode=='block'?B[g][k]:R[g][k],grade=k=='missGap'?'C':/^(condS5|condLin5|condRest5|S5|density5|R_density5|R_opportunity5|R_frontier5|rest5)$/.test(k)?'D':'B'
 if(grade=='B')assert(t.holm>=.05)
 return {...t,grade,denominator:q.comparableN??q.windows,point:mode=='block'?q.mean.point:q.observedMean,context:grade=='D'?'全中机会数 '+x.density_relation[g][5].opportunities+'，有效事件数与时间轴分母分开看':categories[grade]}
 })
 let support=x.perwindow.filter(w=>w.segment=='early'&&w.I5).map(w=>({issue:w.issue,value:w.condS5})),maxDeviation=Math.max(...support.map(t=>Math.abs(t.value-rare.mean.point)))
 eq([rare.comparableN,rare.effectiveB,rare.failed],[2,8895,1105]);assert(maxDeviation<Math.abs(rare.mean.point)-1e-9)
 let note='有效区块均值只能是两个正值的加权平均，最大偏移小于观测均值的绝对值，双侧超越次数必为零。加一修正给出可达最小 p。重复抽样无法补充未观察到的取值，Holm 也不能修复这种退化。'
 let missNote='原始差以开奖后 G41 为条件，零中心不反映漏选的选择效应。扣除各期条件期望后没有足够证据提出号码替换规则。'
 save('statistical_interpretation',{categories,primary,exploratory,earlyCondS5:{support,maxDeviation,block:rare,conditional:R.early.S5,note},G41:{...miss,conditional:R.all.G41,note:missNote},familyChanged:false})
 let f=(v,n=9)=>v.toFixed(n),count=Object.values(normal.report).reduce((s,y)=>s+y.leaves,0)
 let md=`# R13-A　号码共识度研究汇总一致性与独立验收补正

**验收结论为 PASS。** 保留 R13 全部原始统计及研究结论。原目录 33 个清单项和 21 个输入指纹均通过。未改模型、前沿、角色、五档或历史样本，未启动 R14。

## 1　六处遗漏如何修复

原验证遗漏了部分嵌套字段和检验集合的完整性。本次读取 18 个待验数据文件，递归比较 ${count} 个叶值，同时检查字段存在、类型、额外字段和数组长度。基准由冻结输入重建，待验汇总不参与生成基准。

|原缺口|验收来源|单项结果|
|---|---|---|
|全期 S 均值|按每池实际交集重算 S 后按期平均|拦截|
|内部 B 的双侧 p|固定 H 重放并核实解析方差、方向、分母与可达范围|拦截|
|L4 高共识开出数|独立遍历合格对，以可比对减仅低和均未中复算|拦截|
|G41 条件期望|按池枚举成功集合，限制 M0 未中，复核每期条件均值|拦截|
|至少中 4 的 β|直接由超几何概率质量、交叉矩和有限总体方差计算|拦截|
|重复 ID 顶替末项|固定检验集合与逐项来源匹配|拦截|

前六项逐一运行。第七项联合篡改要求同一进程同时报告全部六处预定错误，不能只拦截第一处。另覆盖七项检验族错误、字段删除、错误类型、校准记录、三区案例和逐期明细。共 ${results.length} 项，正常原件、正常副本、还原副本均退出 0，错误副本全部退出 2。仅预定文件、字段及断言码匹配才算拦截。详见 R13A_injection_tests.json。

## 2　复算范围与方法

- **独立复算。** 以 R10 原池、R12 独立复算逐期记录和冻结 NPZ 为依据。按原始槽位恢复角色及参与次数，枚举同窗对并按组与窗口等权。重建 1490 期、1486 个有效窗口、33181 池、52010 个号码记录及 641 个多角色记录。L1 至 L4 有效对分别为 ${Object.values(x.pair_summary.all).map(y=>y.comparable).join('、')}。逐池重建 101 期机会、76 期漏选及 7 期 9 个全中池，包含逐期和分类汇总。
- **区块复算。** 原轴非循环 33 期，截尾后过滤，mulberry32 种子 20261229，每段 10000 次。另写起点生成、区块直接求和和分母计算，逐项比较 3 段 × 33 指标 × 累计及均值共 198 项。区间取有效次数 2.5% 和 97.5% 下取整位置。
- **原程序重放。** 沿用 R13 的输入读取与指纹锁、condition.js 的 200000 次模拟及随机数顺序。模拟 p、区间和模拟误差来自同程序重放，不宣称第二套独立模拟。另按池枚举四元组及第五个号码，去重后累积覆盖重数，独立核实机会和漏选条件矩、斜率与余项。D、B 按有限总体公式计算。共 21 组核对方向、分母、支持范围、零中心及解析标准误，模拟均值须在零点六个标准误以内（即 ±6 SE）。校准记录逐字段比较。
- **文件一致性。** 原 R13 清单散列已固定，另核对输入、只读快照和复原副本。文件散列不代替统计断言。完整数值比较规则见运行说明。

|核准指标|复算值|
|---|---:|
|全期平均 S| ${f(B.all.S.mean.point)} |
|全期平均 D| ${f(B.all.D.mean.point)} |
|入口 A 均值| ${f(B.all.A.mean.point)} |
|内部 B 均值| ${f(B.all.B.mean.point)} |
|至少中 4 前沿线性 / 余项| ${f(B.all.linear4.sum.point,8)} / ${f(B.all.rest4.sum.point,8)} |
|至少中 4 条件密度线性 / 余项| ${f(B.all.condLin4.sum.point,8)} / ${f(B.all.condRest4.sum.point,8)} |

## 3　检验族完整性与证据等级

每段区块 33 个指标去掉 S 后为 32 个检验，另有 7 个模拟检验。三段合计 117，排除全期 D 的两项主检验，保留 115。按规定名称独立构建集合，核对唯一性、缺失、外来项、非降序、原始来源及逐项 Holm 累计最大值。并列 p 允许同值项目互换。未改变检验族。等级只用于解释，不改变排序、p 值或校正结果。

|等级|代表项目|解释|
|---|---|---|
|A|全期 D|模拟双侧 p ${f(R.all.D.twoSided,6)}，区块 p ${f(B.all.D.mean.p,6)}。无充分证据修改模型。|
|B|全期内部 B|条件模拟 p ${f(R.all.B.twoSided,6)}，Holm p ${f(T.find(t=>t.id=='all.sim.B').holm,6)}，保留为探索性关联。|
|C|原始 missGap|三个时段原始差均通过 Holm，但受开奖后选择影响。|
|D|early.block.condS5|仅 2 个可比窗口，极小区块 p 受重采样退化影响。|

### 为什么早段全中机会的极小 p 不能作为发现

17039 和 19121 两个窗口的中心化共识差分别为 ${support.map(y=>f(y.value)).join(' 和 ')}。均值 ${f(rare.mean.point)}，最大可达偏移 ${f(maxDeviation)}。有效重采样 8895 次，1105 次无样本。区块原始 p 为 1/8896 ≈ ${f(rare.mean.p,8)}，Holm p 为 ${f(T.find(t=>t.id=='early.block.condS5').holm,8)}。同段条件随机参考 p 为 ${f(R.early.S5.twoSided,6)}。

${note} 条件模拟允许在各自机会集合中出现其他开奖，回答的问题不同。

### 漏选条件的影响

G41 的原始差为 ${f(miss.gap.mean.point)}，同样满足有机会但 M0 漏选的条件期望为 ${f(miss.expected)}。修正差 ${f(miss.centered.mean.point)}，区块均值 95% 区间为 [${miss.centered.mean.ci95.map(y=>f(y)).join(', ')}]，条件模拟双侧 p 为 ${f(R.all.G41.twoSided,6)}。${missNote}

## 4　历史复现边界

动态快照保留 37 期和 2967 期，均止于 26149（2026-12-28），前区 01 15 18 23 33，后区 06 07。最新动态窗口 26117—26149。未重复入库或修改历史预登记。冻结研究仍为 17001—26147。复现依赖原项目的冻结文件，补正包只随附两份动态 CSV。限项补正完成，等待统筹者最终审核。
`
 fs.writeFileSync(path.join(dir,'R13A_补正报告.md'),md.replace('零点六个标准误以内','距零不超过六个标准误的范围内'))
}
