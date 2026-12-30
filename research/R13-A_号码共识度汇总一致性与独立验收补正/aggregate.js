const {sum,avg,stats,seq,obj,stages,select,levels,layers,metrics,sims,eq,near}=require('./base')
function family(B,R){
 let sources={}
 for(let g of stages){
 for(let m of metrics)if(m!='S'&&(g!='all'||m!='D'))sources[g+'.block.'+m]=B[g][m].mean.p
 for(let m of sims)if(g!='all'||m!='D')sources[g+'.sim.'+m]=R.segments[g][m].twoSided
 }
 eq(Object.keys(sources).length,115)
 let last=0
 return Object.keys(sources).sort((a,b)=>sources[a]-sources[b]).map((id,i)=>{
 let p=sources[id];last=Math.min(1,Math.max(last,p*(115-i)));return {id,p,holm:last}
 })
}
module.exports=(data,ref,cal,B,src)=>{
 let {W,v,cases,projection,nums,pairRows}=data
 let high=cases.map(({w,...other})=>({...w,...other})),miss=high.filter(w=>w.G4=='G41'),full=high.filter(w=>w.J5).map(w=>({...w,fullSuccess:w.success.filter(t=>t.hits==5)}))
 eq([miss.length,full.length,sum(full.map(w=>w.fullSuccess.length))],[76,7,9])
 let segment={},entry={},strata={},pair={},linear={...projection},density={}
 for(let g of stages){
 let t=select(W,g),a=select(v,g),n=a.length,b=B[g],refg=ref.segments[g],tot=key=>sum(a.map(w=>w[key])),cross=(x,y)=>(sum(a.map(w=>w[x]*w[y]))-tot(x)*tot(y)/n)/(n-1)
 segment[g]={originalN:t.length,validN:n,empty:t.filter(w=>w.empty).map(w=>w.issue),poolCount:tot('M'),D:b.D,S:b.S,sd:Math.sqrt(cross('D','D')),positive:a.filter(w=>w.D>0).length,negative:a.filter(w=>w.D<0).length,zero:a.filter(w=>!w.D).length,analyticVarSum:tot('varS'),reference:refg.D}
 entry[g]={A:b.A,B:b.B,covariance:cross('A','B'),analyticVarBSum:tot('varB'),BReference:refg.B}
 strata[g]=obj(layers,key=>{
 let keep=a.filter(w=>w.layers[key].n),count=sum(keep.map(w=>w.layers[key].n)),hits=sum(keep.map(w=>w.layers[key].hits))
 return {count,hits,expected:count/7,excess:hits-count/7,exposureRate:hits/count,windows:keep.length,windowRate:avg(keep.map(w=>w.layers[key].rate)),windowExcess:b[key]}
 })
 pair[g]=obj(levels,key=>{
 let counts=obj(['comparable','tie','highOnly','lowOnly','both','neither','groups'],col=>sum(a.map(w=>w.pairs[key][col])))
 let high=counts.comparable-counts.lowOnly-counts.neither,low=counts.comparable-counts.highOnly-counts.neither
 return {...counts,high,low,rawDiff:(high-low)/counts.comparable,incomparable:a.filter(w=>w.pairs[key].groups==0).length,equalWeight:b['pair'+key]}
 })
 linear[g]={};density[g]={}
 for(let k of [4,5]){
 linear[g][k]={linear:b['linear'+k],remaining:b['rest'+k],total:b['R_frontier'+k]}
 let z=a.filter(w=>w['J'+k]>0),m=z.map(w=>w['conditional'+k])
 density[g][k]={opportunities:z.length,actualS:avg(z.map(w=>w.S)),expectedS:avg(m.map(y=>y.meanS)),zeroVariance:m.filter(y=>y.varS<1e-20).length,actualDensity:avg(z.map(w=>w['J'+k]/w.M)),expectedDensity:avg(z.map(w=>w['d'+k])),opportunity:b['R_opportunity'+k],density:b['R_density'+k],conditionalLinear:b['condLin'+k],conditionalRest:b['condRest'+k],opportunityWindowLinear:stats(z.map(w=>w['condLin'+k])),opportunityWindowRest:stats(z.map(w=>w['condRest'+k])),conditionalS:b['condS'+k]}
 }
 }
 density.classes=obj(['G41','G42','G43'],key=>{
 let group=high.filter(w=>w.G4==key)
 return {n:group.length,...obj('actualMean min max core zero m0Mean successMean failedMean missedMean keptMean'.split(' '),k=>stats(group.map(w=>w.summary[k]).filter(t=>t!==null)))}
 })
 density.missed={gap:B.all.missGap,expected:avg(miss.map(w=>w.missReference.expected)),centered:B.all.missDelta,lower:miss.filter(w=>w.missGap< -1e-10).length,higher:miss.filter(w=>w.missGap>1e-10).length,tied:miss.filter(w=>Math.abs(w.missGap)<=1e-10).length}
 for(let [key,n] of Object.entries({S:1.323868208,D:.038153922,A:-.003536148,B:.041690070,missDelta:.008980783}))near(B.all[key].mean.point,n)
 for(let [key,n] of Object.entries({linear4:1.93977076,rest4:4.91187122,condLin4:3.33159548,condRest4:1.32312768}))near(B.all[key].sum.point,n)
 return {segment_summary:segment,entry_internal_decomposition:entry,pair_summary:pair,consensus_strata:strata,linear_projection:linear,density_relation:density,conditional_reference:ref,exploratory_tests:family(B,ref),reference_check:cal,block_bootstrap:B,highhit_windows:high,G41_cases:miss,fullhit_cases:full,perwindow:W,consensus_details:nums,pair_details:pairRows,dynamic_update:src.update,'26149_forward_review':src.review}
}
