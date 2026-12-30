const fs=require('fs'),get=n=>JSON.parse(fs.readFileSync('R12_'+n+'.json')),a=get('final_audit'),g=get('segment_summary'),q=get('opportunity_reference'),d=get('density_reference'),b=get('block_bootstrap'),s=get('density_summary').groups
const f=x=>x.toFixed(6),pct=x=>(x*100).toFixed(3)+'%',line=v=>'| '+v.join(' | ')+' |\n',seg={all:'全期',early:'早段',late:'晚段'}
let delta={}
for(let k of [4,5]){
 let e=q.early[k],l=q.late[k],obs=(l.observed-l.expected)/g.late.validN-(e.observed-e.expected)/g.early.validN,upper=0,lower=0
 e.pmf.forEach((p,i)=>l.pmf.forEach((t,j)=>{let v=(j-l.expected)/g.late.validN-(i-e.expected)/g.early.validN;if(v>=obs-1e-12)upper+=p*t;if(v<=obs+1e-12)lower+=p*t}))
 delta[k]={lateMinusEarlyResidualRate:obs,upper,lower}
}
let text=`# R12｜最高 K 前沿机会空间与覆盖密度研究

**历史范围 17001—26147，提交统筹审核。** 结论是保留原模型。全期至少中 4 的机会比均匀参考多 10.33 期，仍在固定概率序列的 95% 区间内。前沿贡献中，实际开奖落在多池共同覆盖区域所对应的密度差贡献更大。早晚段的机会和决胜贡献均变号，不能据此推断可重复的预测优势。

## 1　机会是否超出参考

每期只取 R10 实际访问并冻结的最高 K 去重池。在均匀独立开奖参考下，固定观察到的 q 序列，以 Poisson-binomial 动态规划计算等尾分位数和含等号尾概率。实际/期望比以期数相除。

|门槛|时段|有效期|平均 q|期望|实际|差|比|95% 区间|下尾|上尾|
|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|
`
for(let k of [4,5])for(let t in seg){let x=g[t][k],y=q[t][k];text+=line([k,seg[t],x.valid,pct(x.metrics.q.mean),f(x.Q),x.I,f(x.gap),f(x.ratio),y.ci95.join('–'),f(y.lower),f(y.upper)])}
text+=`
至少中 4 的 101 期没有超过上界 109。完整中 5 的 7 期比期望多 1.634 期，同样处于区间内。两者都没有给出全期机会明显偏多的证据。

**早晚差异。** 至少中 4 的机会期望下降 0.288 期，实际增加 29 期。早段残差 −9.481，晚段 +19.807。按有效期折算，晚减早的平均 I−q 为 ${pct(delta[4].lateMinusEarlyResidualRate)}。将早晚两段固定概率参考的概率质量逐对相乘并累加，得到这一差值的含等号上尾 ${f(delta[4].upper)}。完整中 5 同口径差值为 ${pct(delta[5].lateMinusEarlyResidualRate)}，上尾 ${f(delta[5].upper)}。至少中 4 的晚段增幅在扣除机会空间变化后依然明显。

33 期区块下，至少中 4 累计 I−q 的全期区间为 [−10.095, 31.228]，早段 [−20.498, 1.290]，晚段 [4.147, 35.184]。区间分别计算。滚动历史会影响后期前沿和 q，固定序列的参考概率不能当作整个滚动过程的无条件精确概率。这里没有进行多重比较校正。

## 2　机会出现后有多少池成功

下表按实际有机会的期等权。理论密度也只在同一批窗口取均值。B1 为逐期从前沿等概率取一个池的累计期望。模拟上尾比较实际密度和与条件模拟密度和。

|门槛|时段|机会|平均成功池数|理论密度|实际密度|B1|M0|漏选|模拟上尾|上尾标准误|
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
`
for(let k of [4,5])for(let t in seg){let x=g[t][k],y=d[t][k];text+=line([k,seg[t],x.I,f(x.conditional.J.mean),pct(y.meanExpected),pct(y.meanObserved),f(y.observed),x.Y,x.miss,f(y.upper.p),f(y.upper.mcSE)])}
text+=`
至少中 4 的实际条件密度高出约 4.61 个百分点。完整中 5 低约 4.52 个百分点，模拟下尾 0.10827。各段各门槛分别运行 200000 次 mulberry32 模拟，每期仅从自身 H(j)/L、j≥1 抽取。种子为 20261227 加段序号（全、早、晚从 0 起）乘 10 再加门槛。逐期解析方差为 E[(J/M)²]−d²，固定窗口独立抽取时累加方差。尾概率标准误按二项比例估算，模拟尾频率为 0 或 1 时该估计会退化。

## 3　三项贡献为何抵消

各值为逐期计算后累计，单位为相对参考的成功次数差。机会项 d(I−q) 衡量开奖进入机会集合的差异，密度项 I(s−d) 衡量进入后覆盖比例的差异，决胜项 Y−s 比较 M0 与等概率单池。

|门槛|时段|机会|密度|前沿合计|决胜|总差|
|---|---|---:|---:|---:|---:|---:|
`
for(let k of [4,5])for(let t in seg)text+=line([k,seg[t],...['opportunity','density','frontier','decision','total'].map(n=>f(g[t][k].metrics['R_'+n].sum))])
text+=`
至少中 4 的前沿贡献 +6.851642 可拆为机会 +2.196919 和密度 +4.654723。两段实际条件密度接近，机会增加使 B1 从 7.910 升到 14.514，增加 6.604。同期决胜差由 +4.090 降至 −1.514，抵消 5.604。故 M0 只从 12 增到 13，机会兑现率从 33.33% 降到 20.00%。这是事后算术归因，不能确定原因。至少中 4 仅密度项两段同为正，完整中 5 的机会项变号，密度与决胜两段为负，事件太少，无法确认稳定性。

沿用 B1 的逐期成功概率 s 做条件动态规划。至少中 4 实际 25，参考区间 [16,29]，上尾 0.271283。完整中 5 实际 0，参考区间 [0,2]，零次概率 0.641447。

|全期累计贡献的区块 95% 区间|至少中 4|完整中 5|
|---|---:|---:|
`
for(let [n,label] of Object.entries({total:'总差',opportunity:'机会',density:'密度',decision:'决胜',frontier:'前沿'}))text+=line([label,...[4,5].map(k=>b.all['R_'+n+k].sum.ci95.map(f).join(' 至 '))])
text+=`
条件模拟固定了哪些窗口有机会，连续区块同时改变机会构成。至少中 4 的条件密度上尾较小，但区块密度贡献区间跨零。全期总差区间下界略高于零，两个分段的总差区间均含零。完整中 5 从未兑现，重采样无法生成新成功，狭窄或退化区间不能视为等效或稳定劣势的证据。

## 4　漏选与全中案例

G41 的 76 期中，31 期仅 1 池成功，28 期有 2—3 池，合计 59 期（77.63%）。若按比例衡量，18 期不超过 5%，40 期不超过 10%。另有 5 期超过一半的池成功仍漏选。G42 有 23 期选中部分成功池之一，G43 有 2 期所有池都成功。下面的分组全部使用开奖后信息，不能作开奖前筛选条件。

|分组|期数|成功|失败|比例和即条件期望|实际减期望|
|---|---:|---:|---:|---:|---:|
`
function group(label,x){text+=line([label,x.windows,x.success,x.failed,f(x.sumS),f(x.difference)])}
for(let key of ['G41','G42','G43'])group(key,s[key].total)
for(let [i,t] of [1,3,5,10,Infinity].entries())group('全部 · '+['1 池','2—3 池','4—5 池','6—10 池','11 池及以上'][i],s.all.J_upper[t])
for(let [i,t] of [.05,.1,.25,.5,1].entries())group('全部 · '+['(0,5%]','(5%,10%]','(10%,25%]','(25%,50%]','(50%,100%]'][i],s.all.s_upper[t])
text+=`
最后一档包含单列的 G43。按 G 类再细分见 density_summary。

|全中期号|成功池/前沿|L5|q5|d5|s5|机会|密度|决胜|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
`
for(let x of get('fullhit_cases'))text+=line([x.issue,x.J5+'/'+x.frontierSize,x.L5,pct(x.q5),pct(x.d5),pct(x.s5),...[x.R_opportunity5,x.R_density5,x.R_decision5].map(f)])
text+=`
这 7 期 9 池全部属于 G51。fullhit_cases 逐池列出 M0 独有与成功池独有的号码。事后知道哪些池覆盖全部五码，不能证明开奖前能识别它们。

## 5　方法、边界与验收

固定九码有 126 种全中与 3276 种恰中 4 的开奖。对每期每池枚举，通过组合索引累加 J，以 J>0 去重。每期覆盖总重数分别固定为 3402M 与 126M，故 qd=b。机会空间越大，条件平均密度越低。这是组合几何恒等式，不构成预测规律。机会与密度之和恒等于 s−b，加入决胜即 Y−b。

R12_U4.bin、R12_U5.bin 分别保存独立位图。按 opportunity_space 的 offsetBytes 读取每期 40579 字节。升序五数的零基索引为 Σ C(第 i 个数−1,i)，i 从 1 起，字节内低位优先。直方图下标从 0 到 M。机会内分位数按 5%、25%、50%、75%、95% 取累计比例首次达到阈值处。metrics 的 s 含无机会窗口，conditional 仅含机会窗口。分层只含时段、结构、搜索方式和前沿大小。

原轴 1490 期，早段 741 期剔除 21046，晚段 749 期剔除 22043、25002、26147，均为 20201。有效 740、746 期。沿用 33 期、五档各 7、冻结动作及 P4 单结构和 P0 完整路径。直接读取冻结搜索结果，不另行搜索。逐池五码整组回代 K，按中心 1000、100、10、1 和数值字典序复核 M0。精确 15 期，启发式 1471 期，均为多池。M0 总命中 1995，0 至 5 分布为 284、597、442、138、25、0，至少中 3 共 163 期。R11-A.1 只用于交叉检查。

区块按每段原始时间轴独立重置 mulberry32 种子 20261227，等概率抽非循环连续 33 期，拼足后截尾再滤空窗。每段 10000 次，两门槛各指标共用索引，逐次核验恒等式。累计及均值分别排序，取零基 floor(0.025B)、floor(0.975B)。各段有效次数 ${Object.keys(seg).map(t=>b[t].R_total4.sum.effectiveB).join('、')}。验收另用前缀和复算。

运行环境为 Node.js ${a.node}，${a.os.join(' ')}。在独立复算目录依次运行 \`node R12_run.js\`、\`node R12_verify.js\`、\`node report.js\`。默认项目根为上两级，移到其他目录时以 R12_ROOT 指向原项目根并保留末尾斜杠。压缩包不含历史输入。开发阶段曾因统计模块尚未写入、可选字段序列化差异中断，修正后正式复算和验收完成。

预先按早晚段、结构、规模各组合取首期，共 ${a.preselected} 期。独立验收扩大至 ${a.independentWindows} 期，以嵌套循环逐一生成 ${a.drawsChecked} 个期与开奖组合，按位交集验证两套集合和直方图。核对 ${a.pools} 个期池、8 个数组、全部分层、条件矩与区块区间。内存副本异常注入 ${a.tests} 项，未识别 ${a.failed} 项。最终状态 ${a.status}。

### 冻结输入 SHA-256

${get('input_audit').hashes.filter(x=>x.match).map(x=>'- '+x.file.split('/').at(-1)+'  '+x.sha256).join('\n')}

## 6　审核建议

最值得关注的是晚段机会残差升高、两段至少中 4 条件密度均偏高，以及决胜差转负。三者对应不同环节，不能从分层中挑出规则。最大的未解问题是这些现象有多少来自滚动依赖和有限历史波动，能否在独立时间段复现。冻结序列诊断与区块重采样无法解决这一点。证据不足以修改正式模型。

本轮指定计算无未完成项。未改模型、未扩展前沿、未加入后续开奖、未生成未来号码，未启动 R13。到此停止，待统筹审核。
`
fs.writeFileSync('R12_研究报告.md',text)
