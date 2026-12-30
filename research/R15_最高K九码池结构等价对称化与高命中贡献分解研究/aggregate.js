const {sum,avg,seq,plan,obj,near,eq,assert}=require('./base'),{identities}=require('./study')
const stat=a=>({n:a.length,sum:sum(a),mean:avg(a),positive:a.filter(t=>t>1e-12).length,negative:a.filter(t=>t< -1e-12).length,zero:a.filter(t=>Math.abs(t)<=1e-12).length})
module.exports=({W,V},B,R)=>{
 let results={},groups={},family=[],primary=[]
 for(let g of plan.segments){
 let a=W.filter(w=>g=='all'||w.segment==g),v=a.filter(w=>!w.empty),n=v.length,b=B.segments[g]
 let metrics=obj(plan.measures,k=>{
 let scores=obj(['B0','B1','B1S','M0','M0S'],x=>stat(v.map(w=>w.scores[x][k])))
 let effects=obj(Object.keys(v[0].diff[k]),e=>stat(v.map(w=>w.diff[k][e])))
 for(let q of ['sum','mean'])identities(obj(Object.keys(effects),e=>effects[e][q]))
 for(let e in effects)near(effects[e].sum,b.metrics[k][e].sum.point)
 if(k!='eq5')for(let e of plan.effects)for(let method of plan.references){
 let id=[g,k,e,method].join('.'),z=method=='block'?b.metrics[k][e].mean:R.segments[g][k+'.'+e]
 near(z.point,effects[e].mean)
 let t={id,n,p:z.twoSided,mcSE:z.mcSE,degenerate:z.degenerate}
 if(plan.primary.includes(id))primary.push(t);else family.push(t)
 }
 return {scores,effects}
 })
 results[g]={originalN:a.length,validN:n,empty:a.filter(x=>x.empty).map(x=>x.issue),metrics}
 groups[g]=obj([4,5],k=>obj(['G1','G2','G3'],group=>{
 let z=v.filter(w=>w['group'+k]==group),key=k==4?'ge4':'eq5',patterns={}
 let rows=z.map(w=>{
 let h=w.h.filter(x=>x>0).sort((a,b)=>b-a),pat=h.join('+')+'|inactive='+w.inactiveActual.length
 patterns[pat]=(patterns[pat]||0)+1
 return {issue:w.issue,n:w.n,h:w.h,inactiveActual:w.inactiveActual,originalHits:w['success'+k],B1:w.scores.B1[key],B1S:w.scores.B1S[key],M0:w.scores.M0[key],M0S:w.scores.M0S[key],frontIdentity:w.diff[key].frontIdentity,m0Identity:w.diff[key].m0Identity}
 })
 return {windows:z.length,originalPools:sum(rows.map(x=>x.originalHits)),stats:obj(['B1','B1S','M0','M0S','frontIdentity','m0Identity'],name=>stat(rows.map(x=>x[name]))),patterns,rows}
 }))
 }
 eq(family.length,34);eq(primary.length,2)
 let last=0;family.sort((a,b)=>a.p-b.p||a.id.localeCompare(b.id)).forEach((t,i)=>t.holm=last=Math.max(last,Math.min(1,(34-i)*t.p)))
 return {results,groups,tests:{primary,family}}
}
