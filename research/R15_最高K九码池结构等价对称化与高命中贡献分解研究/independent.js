const {sum,avg,eq,near,assert}=require('./base')
module.exports=(data,res,op,tests,B,R)=>{
 let ids=new Map(),poolBy=Object.groupBy(data.allPools,p=>p.issue)
 const scores={mean:x=>x,ge3:x=>+(x>=3),ge4:x=>+(x>=4),eq5:x=>+(x==5)}
 for(let g of ['all','early','late']){
 let rows=data.raw.filter(x=>g=='all'||x.row.segment==g),n=rows.length,z=res[g]
 eq([z.originalN,n,z.validN,B.segments[g].denom],{all:[1490,1486,1486,1486],early:[741,740,740,740],late:[749,746,746,746]}[g])
 for(let [k,score] of Object.entries(scores)){
 let uniform={mean:9/7,ge3:30702/324632,ge4:3402/324632,eq5:126/324632}[k],values=[]
 for(let {row:w,P} of rows){
 let a=poolBy[w.issue],orig=P.map(p=>score(p.filter(x=>w.actual.includes(x)).length)),s=a.map(y=>sum(y.counts.map((t,i)=>score(i)*t))/y.size)
 let b=avg(orig),c=avg(s),m=orig[w.m0Index],t=s[w.m0Index]
 let scores={B0:uniform,B1:b,B1S:c,M0:m,M0S:t},effects={total:m-uniform,occupancy:c-uniform,frontIdentity:b-c,decision:m-b,front:b-uniform,m0Identity:m-t,m0Occupancy:t-uniform,decisionOccupancy:t-c,decisionIdentity:m-b-(t-c)}
 for(let f in scores)near(scores[f],w.scores[f][k])
 for(let f in effects)near(effects[f],w.diff[k][f])
 values.push({scores,effects})
 }
 for(let type of ['scores','effects'])for(let [f,x] of Object.entries(z.metrics[k][type])){
 let v=values.map(y=>y[type][f]);near(sum(v),x.sum);near(avg(v),x.mean);eq(x.n,n)
 eq(x.positive,v.filter(t=>t>1e-12).length);eq(x.negative,v.filter(t=>t< -1e-12).length);eq(x.zero,n-x.positive-x.negative)
 }
 if(k=='ge4'||k=='eq5'){
 let j=k=='ge4'?4:5
 for(let [name,y] of Object.entries(op[g][j])){
 let ids=values.flatMap((x,i)=>(x.scores.B1?'G1':x.scores.B1S?'G2':'G3')==name?[i]:[])
 eq(y.windows,ids.length);eq(y.rows.map(w=>w.issue),ids.map(i=>rows[i].row.issue));eq(y.originalPools,sum(ids.map(i=>Math.round(values[i].scores.B1*rows[i].P.length))))
 for(let [f,stat] of Object.entries(y.stats))near(stat.sum,sum(ids.map(i=>values[i].scores[f]??values[i].effects[f])))
 }
 }
 if(k!='eq5')for(let effect of ['frontIdentity','m0Identity']){
 ids.set([g,k,effect,'conditional'].join('.'),R.segments[g][k+'.'+effect].twoSided)
 ids.set([g,k,effect,'block'].join('.'),B.segments[g].metrics[k][effect].mean.twoSided)
 }
 }
 }
 for(let id of ['all.ge4.frontIdentity.conditional','all.ge4.frontIdentity.block']){
 let t=tests.primary.find(x=>x.id==id);eq(t.p,ids.get(id));ids.delete(id)
 }
 eq(tests.primary.length,2);eq(tests.family.length,34);eq(ids.size,34)
 let ordered=[...ids.values()].sort((x,y)=>x-y)
 for(let [i,t] of tests.family.entries()){
 eq(t.p,ordered[i]);eq(t.p,ids.get(t.id));assert(ids.delete(t.id));eq(t.holm,Math.min(1,Math.max(...ordered.slice(0,i+1).map((p,j)=>p*(34-j)))))
 }
 eq(ids.size,0)
}
