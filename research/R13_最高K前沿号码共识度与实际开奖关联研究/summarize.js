const {save,fs}=require('./source'),{sum,mean,stat,dict,cov,pmf,mu,varX,coef,pairs,layers,segs,choose}=require('./math')
const lines=n=>fs.readFileSync('R13_'+n+'.jsonl','utf8').trim().split('\n').map(JSON.parse)
module.exports=()=>{
 let W=lines('perwindow'),V=W.filter(w=>!w.empty),hi=lines('highhit_windows'),B=require('./blocks')(W),ref=JSON.parse(fs.readFileSync('R13_conditional_reference.json')),tests=[]
 for(let g of segs){
 for(let [k,x] of Object.entries(B[g])){
 delete x.sum.p
 if(k=='S'){delete x.mean.p;continue}
 if(x.mean.p!=null&&!(k=='D'&&g=='all'))tests.push({id:g+'.block.'+k,p:x.mean.p})
 }
 for(let [k,x] of Object.entries(ref.segments[g]))if(!(k=='D'&&g=='all'))tests.push({id:g+'.sim.'+k,p:x.twoSided})
 }
 let max=0;tests.sort((x,y)=>x.p-y.p).forEach((x,i)=>x.holm=max=Math.max(max,Math.min(1,x.p*(tests.length-i))))
 save('exploratory_tests',tests);save('block_bootstrap',B)
 let seg={},entry={},strata={},pair={},linear={pmf,mu,varX,coef},density={}
 for(let g of segs){
 let raw=choose(W,g),v=choose(V,g),n=v.length,b=B[g],col=k=>v.map(x=>x[k]),D=col('D')
 seg[g]={originalN:raw.length,validN:n,empty:raw.filter(x=>x.empty).map(x=>x.issue),poolCount:sum(col('M')),D:b.D,S:b.S,sd:Math.sqrt(cov(D,D)),positive:D.filter(x=>x>0).length,negative:D.filter(x=>x<0).length,zero:D.filter(x=>x==0).length,analyticVarSum:sum(col('varS')),reference:ref.segments[g].D}
 entry[g]={A:b.A,B:b.B,covariance:cov(col('A'),col('B')),analyticVarBSum:sum(col('varB')),BReference:ref.segments[g].B}
 strata[g]=dict(layers,k=>{
 let z=v.map(w=>w.layers[k]),used=z.filter(x=>x.n),count=sum(z.map(x=>x.n)),hits=sum(z.map(x=>x.hits))
 return {count,hits,expected:count/7,excess:hits-count/7,exposureRate:count?hits/count:null,windows:used.length,windowRate:mean(used.map(x=>x.rate)),windowExcess:b[k]}
 })
 pair[g]=dict(pairs,k=>{
 let p=col('pairs').map(t=>t[k]),counts=dict(['comparable','tie','highOnly','lowOnly','both','neither','groups'],f=>sum(p.map(x=>x[f])))
 return {...counts,high:counts.highOnly+counts.both,low:counts.lowOnly+counts.both,rawDiff:counts.comparable?(counts.highOnly-counts.lowOnly)/counts.comparable:null,incomparable:n-b['pair'+k].comparableN,equalWeight:b['pair'+k]}
 })
 linear[g]=dict([4,5],k=>({linear:b['linear'+k],remaining:b['rest'+k],total:b['R_frontier'+k]}))
 density[g]=dict([4,5],k=>{
 let z=v.filter(x=>x['I'+k]),m=z.map(x=>x['conditional'+k])
 return {opportunities:z.length,actualS:mean(z.map(x=>x.S)),expectedS:mean(m.map(x=>x.meanS)),zeroVariance:m.filter(x=>x.zeroVariance).length,actualDensity:mean(z.map(x=>x['s'+k])),expectedDensity:mean(m.map(x=>x.meanDensity)),opportunity:b['R_opportunity'+k],density:b['R_density'+k],conditionalLinear:b['condLin'+k],conditionalRest:b['condRest'+k],opportunityWindowLinear:stat(z.map(x=>x['condLin'+k])),opportunityWindowRest:stat(z.map(x=>x['condRest'+k])),conditionalS:b['condS'+k]}
 })
 }
 density.classes=dict(['G41','G42','G43'],k=>{let z=hi.filter(x=>x.G4==k);return {n:z.length,...dict(Object.keys(z[0].summary),f=>stat(z.map(x=>x.summary[f]).filter(x=>x!=null)))}})
 let misses=hi.filter(x=>x.G4=='G41')
 density.missed={gap:B.all.missGap,expected:mean(misses.map(w=>w.missReference.expected)),centered:B.all.missDelta,lower:misses.filter(x=>x.missGap< -1e-10).length,higher:misses.filter(x=>x.missGap>1e-10).length,tied:misses.filter(x=>Math.abs(x.missGap)<=1e-10).length}
 for(let [n,x] of Object.entries({segment_summary:seg,entry_internal_decomposition:entry,consensus_strata:strata,pair_summary:pair,linear_projection:linear,density_relation:density}))save(n,x)
}
