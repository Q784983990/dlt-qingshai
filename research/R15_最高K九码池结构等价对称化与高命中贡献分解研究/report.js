module.exports=(results,groups,tests,B,R,cases)=>{
let text='',add=t=>text+=t+'\n\n',row=t=>text+='| '+t.join(' | ')+' |\n',table=t=>{row(t);row(t.map(()=>'---'))},f=x=>x.toFixed(6),pct=x=>(x*100).toFixed(2)+'%',ci=x=>x.map(f).join(' 至 '),seg={all:'全期',early:'早段',late:'晚段'},metrics={ge4:'至少中4',eq5:'完整中5',mean:'命中数',ge3:'至少中3'},v=results.all.metrics.ge4,e=v.effects,z=v.scores
add('# R15　最高 K 九码池结构等价对称化与高命中贡献分解研究')
add('**主要结论**　保持每个原池的类占用数量不变，等价类内均匀选择后，至少中 4 的前沿累计期望从 '+f(z.B1.sum)+' 降至 '+f(z.B1S.sum)+'，差 '+f(e.frontIdentity.sum)+' 次。相对均匀九码，原正差 '+f(e.front.sum)+' 中仍保留 '+f(e.occupancy.sum)+' 次（'+pct(e.occupancy.sum/e.front.sum)+'）。这是历史差额比例，不能当作因果份额。两种主参考均未提供稳定优势的充分证据。')
add('原 M0 实际成功 '+z.M0.sum+' 次，M0-S 累计期望 '+f(z.M0S.sum)+' 次。原 M0 相对前沿决胜差额 '+f(e.decision.sum)+' 中，占用向量差额 '+f(e.decisionOccupancy.sum)+'，具体号码身份的相对差额 +'+f(e.decisionIdentity.sum)+'。全期正差来自后一项，前一项抵消了部分正差。')
add('## 1　范围与数学参考')
add('冻结区间 17001—26147，原轴 1490 期，剔除 21046、22043、25002、26147 后有效 1486 期。早段截至 21150，741 期有效 740 期；晚段从 22001 起，749 期有效 746 期。动态 26148、26149 及后续记录不参与计算。只读核验 R13-A 快照。沿用 1218195 组合法五码、33181 个期池、7924 个完整活跃类和 47809 个完全等价对。')
add('**交换轨道证明。** 任意类内置换都能分解成该类的两两交换。每个交换保持合法五码集合不变，复合后仍保持。置换将原池覆盖的合法五码双射到变换后池覆盖的合法五码，故 K 不变。类内置换不改变占用向量；反之，同一向量的两个池可在各类中把已选子集一一对应，再把余集一一对应，合并即为所需置换。因此每个向量恰对应一个轨道，大小是各类 C(n,r) 的乘积。只研究原前沿涉及的轨道，不声称找到全局最优或其全部并列解。')
add('完整类含零共识活跃号码。不活跃号码不入池。每类有 n 个号码、实开 h 个、池选 r 个，命中 x 的计数为 C(h,x)C(n−h,r−x)。类间独立，逐类卷积后取得 0—5 中分布。均值为 Σ rh/n。B1-S 中每个原池权重 1/M，向量总权重为原池重数除以 M。M0-S 只取原 M0 向量。未将交换池并入前沿。')
add('B0 按 C(35,5)=324632 计算，至少中 4 为 3402/324632，完整中 5 为 126/324632。B1 是原前沿池等概率平均，M0 是原决胜池实绩。B1-S 与 M0-S 都是给定历史开奖后的数学期望。')
add('## 2　五个对象与三套分解')
table(['时段','累计指标','B0','B1','B1-S','M0','M0-S'])
for(let g in seg)for(let k in metrics)row([seg[g],metrics[k],...Object.values(results[g].metrics[k].scores).map(x=>f(x.sum))])
add('\n命中数行是各期命中数的累计，其他行为成功次数或期望次数。全期平均命中按 1486 期等权，依表头次序为 '+Object.values(results.all.metrics.mean.scores).map(x=>f(x.mean)).join('、')+'。')
table(['时段','指标','总差','占用保留','前沿身份','决胜','M0占用','M0身份','决胜占用','决胜身份'])
for(let g in seg)for(let k in metrics){let d=results[g].metrics[k].effects;row([seg[g],metrics[k],...['total','occupancy','frontIdentity','decision','m0Occupancy','m0Identity','decisionOccupancy','decisionIdentity'].map(key=>f(d[key].sum))])}
add('\n第一套，M0−B0 = (B1-S−B0) + (B1−B1-S) + (M0−B1)。第二套，M0−B0 = (M0-S−B0) + (M0−M0-S)。第三套，M0−B1 = (M0-S−B1-S) + [(M0−M0-S)−(B1−B1-S)]。均按未舍入数逐期及分段验证。')
let mean=results.all.metrics.mean.effects
add('对平均命中，类内单号边际概率是 r/n。对原池等权平均后，它恰等于该完整类的原共识度均值。因此 B1=S，B1-S=Sstar，B1−B1-S=fullWithin，B1-S−9/7=fullMean。三项累计核对为 '+f(mean.front.sum)+' = '+f(mean.occupancy.sum)+' + '+f(mean.frontIdentity.sum)+'。这些等式不增加独立证据。')
add('至少中 4 的前沿身份项早晚均正，晚段更大。占用保留项从早段负转为晚段正，决胜项从正转负。全期决胜差额不代表两段都受益。')
add('## 3　新增机会能否抵消原机会的变化')
table(['目标','组别','窗口','原成功池次','B1','B1-S','前沿差','M0','M0-S','M0差','前沿正/负/零'])
for(let k of [4,5])for(let [name,t] of Object.entries(groups.all[k])){let m=t.stats,r=m.frontIdentity;row([k,name,t.windows,t.originalPools,...['B1','B1S','frontIdentity','M0','M0S','m0Identity'].map(n=>f(m[n].sum)),[r.positive,r.negative,r.zero].join('/')])}
let g4=groups.all[4],g5=groups.all[5]
add('\nG1 原有成功池且对称化仍有机会，G2 只有对称化机会，G3 均无机会。原池必在自身轨道内，原成功但对称化概率为零的窗口数为 0。另以各类最多可命中数 Σ min(r,h) 独立核对支持集。')
add('至少中 4 新增 '+g4.G2.windows+' 期，仅带来 '+f(g4.G2.stats.B1S.sum)+' 次 B1-S 期望，平均每期 '+pct(g4.G2.stats.B1S.mean)+'。原有机会减少 '+f(g4.G1.stats.frontIdentity.sum)+' 次，净减少 '+f(e.frontIdentity.sum)+' 次。完整中 5 新增 '+g5.G2.windows+' 期，B1-S 期望 '+f(g5.G2.stats.B1S.sum)+' 次，超过原 7 期的期望损失。以上新增机会均未记为原模型成功。')
add('### 完整中 5 的原有与新增机会')
table(['期号','组别','原成功池/总池','B1','B1-S','M0-S'])
for(let x of cases.eq5)row([x.issue,x.group,x.originalHits+'/'+x.M,f(x.originalRatio),f(x.B1S),f(x.M0S)])
add('\n原 7 期 9 池均保留非零全中机会。6 期的 B1-S 低于 B1，22062 升高。实际成功池依赖具体号码，但这 7 期的机会存在性不依赖原不对称保留。原 M0 全中 0 次，部分 M0 向量根本无法覆盖当期五数。全中结果只作稀少事件描述。')
add('## 4　双侧参考与统计解释')
table(['时段','至少中4差额','每期均值','条件参考 95%','条件 p','p 标准误','区块 95%','区块 p','p 标准误'])
for(let g in seg)for(let key of ['frontIdentity','m0Identity']){let x=R.segments[g]['ge4.'+key],y=B.segments[g].metrics.ge4[key].mean;row([seg[g],key=='frontIdentity'?'前沿身份':'M0身份',f(x.point),ci(x.interval95),f(x.twoSided),f(x.mcSE),ci(y.ci95),f(y.twoSided),f(y.mcSE)])}
add('\n主指标是全期前沿至少中 4 身份差额。区块累计 95% 区间为 '+ci(B.segments.all.metrics.ge4.frontIdentity.sum.ci95)+'。条件参考固定各完整类实开数量，每期所有池共用同一份重新分配的开奖，保留池间依赖。不活跃实开号固定，因为其身份不影响统计量。等概率联合配置经精确枚举后抽取 200000 次。参考区间描述零中心随机变动。')
add('区块参考在原轴上抽取非循环连续 33 期，截尾后滤空窗，重复 10000 次。区间为均值或累计的百分位区间，双侧 p 比较重采样均值相对观测值的绝对偏移与观测值绝对值。均使用 mulberry32，种子 20261229，含等号、加一修正。两种参考基于同一段历史，不能当成独立复验。')
add('全期主指标的两项参考单列。其余平均命中、至少中 3、至少中 4 的两项身份差额按时段与参考构成 34 项探索族。最小 Holm p 为 '+f(tests.family[0].holm)+'（'+tests.family[0].id+'），没有探索项通过 5% 校正。完整中 5 的参考数值不作显著性主张。')
add('## 5　审核建议')
add('占用方式值得作为独立前瞻验证的研究对象，因为至少中 4 的对称化差额仍为正，同时早晚段反向。它保留了原搜索产生的占用权重，不等同于纯粹的合法结构效应。原 L4-E 的高共识与较小号码方向完全重合，本轮也无法将号码顺序、种子和共识本身的影响分离。历史身份差额不能解释为预测力。现有证据不支持更改 P4、P0 或 M0。未进行新搜索，未生成未来号码，未启动 R16。')
return text
}
