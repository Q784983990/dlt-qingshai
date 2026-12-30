module.exports=s=>{
const a=s.consensus_asymmetry.all,t=a.totals,e=s.search_type_comparison.all.E,h=s.search_type_comparison.all.H,d=s.between_within_decomposition,z=s.zero_consensus_analysis.all,l=s.L4_decomposition,c=s.core_classification,ref=s.conditional_reference.segments,bias=s.order_bias.all,tests=s.exploratory_tests
const f=x=>x==null?'—':x.toFixed(6),pct=x=>x==null?'—':(100*x).toFixed(3)+'%',seg={all:'全期',early:'早段',late:'晚段'},ci=x=>x?x.map(f).join(' 至 '):'—'
let out='',add=x=>out+=x+'\n\n',row=v=>out+='| '+v.join(' | ')+' |\n',table=x=>{row(x);row(x.map(()=>'---'))}
add('# R14　最高 K 前沿号码结构等价性与共识偏差来源研究')
add('**结论：原共识度可保留为独立前瞻研究的候选变量，暂不用于选号。** 在合法五码可完全互换的号码之间，冻结搜索前沿仍表现出明显不对称。R13 的严格配对正差主要来自这些真正等价的号码。历史正差不能说明较小号码或靠近档内中心的号码具有开奖优势。')
add('## 1　可互换性与前沿封闭')
add('历史范围 17001—26147，共 1490 期。早段截至 21150，741 期中有效 740 期。晚段自 22001 起，749 期中有效 746 期。空窗 21046、22043、25002、26147。共 33181 个冻结期池。动态 26148、26149 已隔离，核对截至 26149 的 26117—26149 窗口，不回写登记。')
add('以窗口内号码暴露计，'+t.active.sum+' 次活跃号码中 '+t.multiNumbers.sum+' 次有等价替代（'+pct(t.multiNumbers.sum/t.active.sum)+'）。共 '+t.classes.sum+' 个类，其中单号类 '+t.singles.sum+' 个，多号类 '+a.multi+' 个。完全等价对 '+a.pairCount+' 对，其中跨旧档 '+t.crossBand.sum+' 对、跨角色集合 '+t.crossRole.sum+' 对。未参与合法五码的号码不计入这些分母。')
add('同角色集合、同总参与次数、同中心距离的 '+t.sameConditions.sum+' 对中有 '+t.sameConditionsEquivalent.sum+' 对完全等价。再限同旧档，有 '+t.sameBandConditions.sum+' 对，其中等价 '+t.sameBandConditionsEquivalent.sum+' 对。表面条件不能替代精确集合判定。')
add('**判定与证明。** 同含或同不含 a、b 的五码在交换下不变。只含其一的五码删除该号码后，双向四元补全集完全相等，当且仅当交换保持合法集合。使用唯一整数位集精确计数。自反由恒等映射给出，交换为自身逆，且 (ac)=(ab)(bc)(ab)，故成等价关系。逐窗检查成员集合一致。')
add('交换给出 S 中合法五码与交换池中合法五码的双射，因此 K 相等。若保留全部全局最优池，同一交换也给出包含 a 与包含 b 的最优池之间的双射，出现次数相同。反向推理不成立，次数相同不保证前沿封闭。')
table(['搜索','窗口','非封闭窗口','共识不等窗口','等价对','共识不等对','平均类内极差','平均不等类比例'])
for(let [k,v] of [['精确',e],['启发式',h],['全部',a]])row([k,v.windows,v.nonclosed,v.asymWindows,v.pairCount,v.pairUnequal,f(v.totals.delta.mean),pct(v.totals.asymRate.mean)])
add('\n共 '+t.nonclosed.sum+' 个交换对不封闭，交换后缺失 '+t.missingImages.sum+' 个池次，按期去重后共 '+t.uniqueMissing.sum+' 个同 K 池。这里只计算单次交换像，不是全部漏池数。未将这些对象加入前沿。启发式的最高 K 指原搜索已访问池的最高值；缺失同分池说明并列集合不完整，不能判定其 K 低于全局最优。精确组使用原枚举结果，本轮未重新搜索。两组活跃规模不同，不能归因于搜索方式本身。')
add('## 2　类内共识度与顺序')
add('多号类中 '+t.asymmetric.sum+' 个出现不等共识。类内号码等权、每期多号类等权、窗口等权的平均总体方差为 '+f(t.classVariance.mean)+'。按等价对等权，绝对差均值为 '+f(a.pairMeanAbs)+'。')
table(['极差','类数','类占比','先按窗口等权的比例'])
a.deltaBins.forEach((x,i)=>row([['0','(0,0.10]','(0.10,0.25]','(0.25,0.50]','(0.50,0.75]','(0.75,1]'][i],x.count,pct(x.share),pct(x.windowShare)]))
add('\n下表第一方按各行所列方向定义。差额为第一方共识度减另一方。种子只在启发式窗口按冻结顺序还原，每个活跃号取含它的首组与中心分最高的首组，再按原行号去重。没有执行贪心或局部优化。')
table(['第一方及条件','对数','第一方高','对方高','相同','对等权差','窗口等权差'])
for(let [name,x] of [['较小号',bias.all.small],['较小号，同中心距离',bias.all.sameDistanceSmall],['较小号，同角色及参与次数',bias.sameRoleParticipation.small],['较近中心',bias.all.nearer],['较近且号小',bias.all.smallNear],['较近且号大',bias.all.largeNear],['第4位',bias.all.position4],['种子覆盖更多',bias.all.moreSeeds],['较小号，同种子次数',bias.all.sameSeedSmall]])row([name,x.pairs,x.firstHigher,x.secondHigher,x.tie,f(x.pairMean),f(x.windowMean)])
add('\n小号和种子覆盖较多的一侧在冻结前沿中更常获得高共识。号码顺序、种子及字典序共同作用，不能用这些对照单独识别某一步的因果效应。')
add('## 3　内部贡献的两种分解')
add('令 S 为实开五数共识度之和，H 为进入前沿的实开号数，U 为正共识号码数。只在各类正共识子集内求均值 Cbar，其他号码取零。类间项为实开 Cbar 之和减 9H/U，类内项为实开 C−Cbar 之和。两项逐期相加为 B。辅助分解按含零的完整活跃类求 Cstar，未参与号码置零，Sstar−9/7 与 S−Sstar 相加为 D。')
table(['时段','项目','累计','均值','标准差','正 / 负 / 零','均值区块 95%'])
for(let g in seg)for(let [key,label] of Object.entries({B:'B',between:'类间',within:'类内（主）',fullMean:'完整类均值项',fullWithin:'完整类内差异'})){let x=d[g][key];row([seg[g],label,f(x.sum.point),f(x.mean.point),f(x.sd),[x.positive,x.negative,x.zero].join(' / '),ci(x.mean.ci95)])}
add('\n类间和类内样本协方差按全、早、晚顺序为 '+Object.keys(seg).map(g=>f(d[g].covariance)).join('、')+'。全期类内占累计 B 的 '+pct(d.all.within.sum.point/d.all.B.sum.point)+'，是有符号差额之比。类内不等于全部搜索偏差，类间也不能认定为动作预测规律。两段方向一致，晚段较大，早段类内区间跨零。')
add('有 '+z.classes+' 个等价类同时包含零与正共识，涉及 '+z.windows+' 期、'+z.numbers+' 个号码暴露，其中 '+z.omitted+' 个零共识、'+z.cores+' 个共同核心。这些窗口的正共识类内项累计 '+f(z.impact.within.sum)+'，完整类内差异累计 '+f(z.impact.fullWithin.sum)+'，相差 '+f(z.change.sum)+'。Cstar 仅作数学诊断。')
add('## 4　两种随机参考')
table(['时段','类内参考','有效期','有方差期','解析均值','解析方差（均值）','模拟 95%','双侧 p','模拟标准误'])
for(let g in seg)for(let key of ['uniform.within','fixed.within']){let x=ref[g][key];row([seg[g],key,x.n,x.variableWindows,f(x.center),x.variance.toFixed(9),ci(x.reference95),f(x.twoSided),f(x.mcSE)])}
add('\n全期两种主参考均显示名义双侧 p 略低于 0.05。它们使用同一历史结果，不能当成两次独立验证。均匀参考每期从 35 个号码无放回抽 5 个。固定参考在各正共识子类或完整类中分别固定开出数，无放回抽取；未参与部分的零贡献保持不变。固定正子类计数后，类间项成为常数，不作显著性判断。')
add('若一组 n 个值抽 h 个，和的期望为 h 倍组均值，方差为 h(n−h)/(n−1) 倍总体方差，常数组为零。独立组方差相加后除以窗口数平方。每项 200000 次，mulberry32 种子 20261229。区块同种子，各时段重置，非循环连续 33 期共 10000 次，原轴截尾后过滤空窗或不可比项，百分位为零基下取整。')
add('## 5　原 L4 严格配对')
table(['时段','子组','对数','窗口','仅高 / 仅低 / 均中 / 均未中','对等权','组等权','窗口等权','窗口 95%','原权重贡献'])
for(let g in seg)for(let k of ['all','E','N']){let x=l[g][k];row([seg[g],k,x.pairs,x.windows,[x.highOnly,x.lowOnly,x.both,x.neither].join(' / '),f(x.pair.mean.point),f(x.group.mean.point),f(x.window.mean.point),ci(x.window.mean.ci95),f(x.additive.mean.point)])}
add('\nE 为完全等价，N 为不等价。独立子组均值不能直接相加。将每对差额除以原组可比对数及当期原组数，按原可比窗口取平均，得到 '+f(l.all.E.additive.mean.point)+' 与 '+f(l.all.N.additive.mean.point)+'，合计 '+f(l.all.all.window.mean.point)+'。原正差主要出自完全等价对。N 仅有 '+l.all.N.pairs+' 对，不作稳定解释。')
add('## 6　共同核心')
table(['时段','类型','暴露','开出','期望','暴露率','暴露 95%','可比期','窗口率','窗口 95%'])
for(let g in seg)for(let [k,x] of Object.entries(c[g]))row([seg[g],k,x.exposures,x.hits,f(x.expected),pct(x.rate),ci(x.exposure.mean.ci95),x.window.comparableN,pct(x.window.mean.point),ci(x.window.mean.ci95)])
add('\nK1 为单号类核心，K2 为全类核心，K3 为存在非核心等价替代的核心。K3 占全部 7173 次核心暴露的 '+pct(c.all.K3.exposures/7173)+'。对 K3 可以从原池交换得到不含该核心的同 K 池。任何一类都不能据此称为全局必选。')
add('## 7　证据边界与审核建议')
add('预设 28 项探索比较，包括三段均匀参考的类间、类内、完整类内，固定参考的两类类内，以及 L4 两组窗口差和 K1—K3 窗口率，扣除全期类内两项主参考。区块比较以零或 1/7 为基准，双侧绝对偏移并加一修正。Holm 最小校正 p 为 '+f(tests[0].holm)+'（'+tests[0].id+'）。没有探索项通过 5% 家族校正。稀少组仅描述。')
add('共识度同时包含合法组合差异和冻结前沿的不对称。最值得独立前瞻核验的是固定类内开出数后仍观察到的类内正差，尚不能区分历史波动和可复现关联。保持 P4、P0、M0 不变，不增加权重、阈值或投注组合。未启动 R15。')
return out
}
