const {sum,avg,stats,seq,obj,plan,near,eq,assert}=require('./input')
function order(q){
 function compare(z,fn){
 let v=z.map(fn),groups=Object.values(Object.groupBy(z,x=>x.issue))
 return {pairs:v.length,firstHigher:v.filter(x=>x>0).length,secondHigher:v.filter(x=>x<0).length,tie:v.filter(x=>!x).length,pairMean:avg(v),windows:groups.length,windowMean:avg(groups.map(g=>avg(g.map(fn))))}
 }
 let small=x=>x.diff,center=x=>x.diff*x.center,seed=x=>x.diff*Math.sign(x.seed)
 let z=q.filter(x=>x.center)
 return {small:compare(q,small),nearer:compare(z,center),position4:compare(q.filter(x=>x.position4),center),sameDistanceSmall:compare(q.filter(x=>!x.center),small),smallNear:compare(z.filter(x=>x.center>0),center),largeNear:compare(z.filter(x=>x.center<0),center),moreSeeds:compare(q.filter(x=>x.seed),seed),sameSeedSmall:compare(q.filter(x=>x.seed===0),small),seedDifference:obj([...new Set(q.filter(x=>x.seed!==null).map(x=>x.seed))],k=>compare(q.filter(x=>x.seed===k),small))}
}
function symmetry(v,c,q){
 let multi=c.filter(x=>x.members.length>1),n=v.length,nonclosed=v.filter(x=>x.nonclosed).length
 let metrics=['sameConditions','sameConditionsEquivalent','sameBandConditions','sameBandConditionsEquivalent','active','classes','singles','multi','maxSize','multiNumbers','equivalent','crossBand','crossRole','nonclosed','missingImages','uniqueMissing','asymmetric','zeroMixed','coreMixed','delta','classMean','classVariance','asymRate']
 let pairs=q.filter(t=>t.diff!=0)
 return {windows:n,nonclosed,nonclosedRate:nonclosed/n,asymWindows:v.filter(t=>t.asymmetric).length,totals:obj(metrics,k=>stats(v.map(t=>t[k]).filter(x=>x!=null))),multi:multi.length,allEqual:multi.filter(t=>t.equal).length,withCore:multi.filter(t=>t.hasCore).length,deltaBins:plan.deltaUpper.map((upper,i)=>{let count=multi.filter(t=>t.bin==i).length;return {upper,count,share:multi.length?count/multi.length:null,windowShare:avg(Object.values(Object.groupBy(multi,t=>t.issue)).map(z=>z.filter(t=>t.bin==i).length/z.length))}}),pairCount:q.length,pairUnequal:pairs.length,pairUnequalRate:q.length?pairs.length/q.length:null,pairMeanAbs:avg(q.map(t=>Math.abs(t.diff)))}
}
module.exports=(h,B,ref)=>{
 let {V,W,classes,orders,paired,cores}=h,by=new Map(paired.map(r=>[r.issue,r]))
 let asym={},search={},bias={},decomp={},zero={},l4={},core={},segment={}
 for(let g of plan.segments){
 let sel=a=>a.filter(t=>g=='all'||t.segment==g),v=sel(V),c=sel(classes),q=sel(orders),b=B[g],n=v.length
 segment[g]={original:sel(W).length,valid:n,empty:sel(W).filter(w=>w.empty).map(x=>x.issue),pools:sum(v.map(x=>x.M)),E:v.filter(x=>x.search=='E').length,H:v.filter(x=>x.search=='H').length}
 asym[g]=symmetry(v,c,q)
 search[g]=obj(['E','H'],mode=>{let pick=a=>a.filter(x=>x.search==mode);return symmetry(pick(v),pick(c),pick(q))})
 bias[g]={all:order(q),sameRoleParticipation:order(q.filter(x=>x.sameRoleCount)),sameRoleVector:order(q.filter(x=>x.sameVector)),H:order(q.filter(x=>x.search=='H')),E:order(q.filter(x=>x.search=='E'))}
 let mu=k=>avg(v.map(x=>x[k])),cov=(k,l)=>sum(v.map(x=>(x[k]-mu(k))*(x[l]-mu(l))))/(n-1)
 decomp[g]={covariance:cov('between','within'),...obj(['B','between','within','D','fullMean','fullWithin'],key=>{
 let a=v.map(x=>x[key]),pos=a.filter(x=>x>1e-12).length,neg=a.filter(x=>x< -1e-12).length
 return {...b[key],sd:Math.sqrt(cov(key,key)),positive:pos,negative:neg,zero:n-pos-neg}
 })}
 let mixed=c.filter(x=>x.mixedZero),affected=v.filter(x=>x.zeroMixed)
 zero[g]={classes:mixed.length,windows:affected.length,issues:affected.map(x=>x.issue),numbers:sum(mixed.map(x=>x.members.length)),omitted:sum(mixed.map(x=>x.counts.filter(f=>!f).length)),cores:sum(mixed.map(x=>x.counts.filter(f=>f==v.find(t=>t.issue==x.issue).M).length)),impact:obj(['within','between','fullMean','fullWithin','D','B'],k=>stats(affected.map(x=>x[k]))),change:stats(affected.map(x=>x.fullWithin-x.within))}
 l4[g]=obj(['all','E','N'],k=>{
 let r=v.map(x=>by.get(x.issue)),t=r.flatMap(z=>z.items).filter(x=>k=='all'||x.kind==k),f='L4'+(k=='all'?'':k)
 return {pairs:t.length,windows:b[f].comparableN,groups:sum(r.map(y=>y.summary[k].groups)),...obj(['highOnly','lowOnly','both','neither'],tag=>t.filter(x=>x.tag==tag).length),pair:b[f+'Pair'],group:b[f+'Group'],window:b[f],additive:b[k=='all'?'L4':'weighted'+k]}
 })
 near(l4[g].all.window.mean.point,l4[g].E.additive.mean.point+l4[g].N.additive.mean.point);eq(l4[g].all.pairs,l4[g].E.pairs+l4[g].N.pairs)
 core[g]=obj(['K1','K2','K3'],k=>{
 let t=sel(cores).filter(x=>x.type==k),hits=t.filter(x=>x.actual).length
 return {exposures:t.length,hits,expected:t.length/7,rate:t.length?hits/t.length:null,exposure:b[k+'Exposure'],window:b[k]}
 })
 }
 let tests=[]
 for(let g of plan.segments)for(let kind of ['uniform','fixed','block'])for(let key of plan[kind]){
 let id=[g,kind,key].join('.'),x=kind=='block'?B[g][key]:ref.segments[g][kind+'.'+key]
 if(!plan.primary.includes(id))tests.push({id,p:kind=='block'?x.p:x.twoSided,degenerate:x.degenerate,n:kind=='block'?x.comparableN:x.variableWindows})
 }
 eq(new Set(tests.map(x=>x.id)).size,28);let last=0
 tests.sort((a,b)=>a.p-b.p||a.id.localeCompare(b.id)).forEach((t,i)=>t.holm=last=Math.max(last,Math.min(1,t.p*(28-i))))
 return {consensus_asymmetry:asym,search_type_comparison:search,order_bias:bias,between_within_decomposition:decomp,zero_consensus_analysis:zero,L4_decomposition:l4,core_classification:core,segment_summary:segment,conditional_reference:ref,block_bootstrap:B,exploratory_tests:tests}
}

