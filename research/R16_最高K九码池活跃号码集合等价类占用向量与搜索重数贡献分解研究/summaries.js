const {K,plan,methods,effects,match,strata,obj,avg,sum,seq,identities,eq,near,assert}=require('./base')
const stat=a=>({n:a.length,sum:sum(a),mean:avg(a),positive:a.filter(x=>x>1e-12).length,negative:a.filter(x=>x< -1e-12).length,zero:a.filter(x=>Math.abs(x)<=1e-12).length})
function summary(v){
 return obj(K,k=>{
 let ref=obj(methods,z=>stat(v.map(w=>w.scores[z][k]))),contrast=obj(effects,e=>stat(v.map(w=>w.delta[k][e])))
 if(v.length)for(let key of ['sum','mean'])identities(obj(effects,e=>contrast[e][key]))
 let equal=v.filter(w=>w.different[k].equal).length
 return {ref,contrast,equal,different:v.length-equal,VDvsVM:obj(['higher','lower','equal'],t=>v.filter(w=>w.different[k].VDvsVM==t).length)}
 })
}
function bias(d){
 let means=f=>avg(d.map(f))
 let weights=obj(['VE','VO','VM'],k=>obj(['hhi','effective','max','chosenWeight'],t=>means(x=>x.stats[k][t])))
 let positions=obj(['m','O','retention'],k=>({top:d.filter(x=>x.chosenRanks[k].higher==0).length,bottom:d.filter(x=>x.chosenRanks[k].lower==0).length,allTied:d.filter(x=>x.chosenRanks[k].tied==x.L).length}))
 let features=obj(Object.keys(d[0].features),key=>{
 let a=d.map(x=>x.features[key]).filter(Boolean)
 return {n:a.length,means:obj(['VE','VO','VM','VD'],z=>avg(a.map(x=>x[z]))),MvsO:stat(a.map(x=>x.VM-x.VO)),MvsE:stat(a.map(x=>x.VM-x.VE)),DvsM:stat(a.map(x=>x.VD-x.VM)),DvsE:stat(a.map(x=>x.VD-x.VE))}
 })
 return {n:d.length,meanL:means(x=>x.L),retention:means(x=>x.retained),tv:obj(['EO','EM','OM'],t=>means(x=>x.tv[t])),weights,positions,features}
}
const steps=['outside','lostOrbit','lostFront','lostDecision','success']
function flow(v,k){
 let groups=obj(steps,stage=>{
 let a=v.filter(w=>w.flow[k].stage==stage)
 return {n:a.length,issues:a.map(x=>x.issue),...summary(a)[k]}
 })
 eq(sum(steps.map(t=>groups[t].n)),v.length)
 let byH=obj(seq(6),h=>{
 let a=v.filter(w=>w.H==h)
 return {n:a.length,...summary(a)[k]}
 })
 let funnel=['all','active','orbit','frontier','M0'].map((name,i)=>{
 let a=v.filter(w=>steps.indexOf(w.flow[k].stage)>=i),n=a.length,next=i==4?null:n-groups[steps[i]].n
 return {name,n,next,conversion:n&&i<4?next/n:null,ref:obj(methods,z=>sum(a.map(x=>x.scores[z][k]))),delta:obj(effects,e=>sum(a.map(x=>x.delta[k][e])))}
 })
 return {groups,byH,funnel}
}
function tests(random,blocks){
 let primary=[],family=[]
 for(let g of strata)for(let k of K.slice(0,3))for(let t of ['uniform','fixedH','block'])for(let e of plan[t]){
 let z=t=='block'?blocks[g].metrics[k][e].mean:random[g].tests[t+'.'+k+'.'+e],id=[g,k,t,e].join('.')
 let out={id,denom:blocks[g].denom,point:z.point,p:z.p,mcSE:z.mcSE,ci95:z.ci95,degenerate:z.degenerate}
 ;(plan.primary.includes(id)?primary:family).push(out)
 }
 for(let [a,n] of [[primary,2],[family,430]]){
 eq(a.length,n);let last=0;a.sort((x,y)=>x.p-y.p||x.id.localeCompare(y.id)).forEach((x,i)=>x.holm=last=Math.max(last,Math.min(1,x.p*(n-i))))
 }
 return {primary,family}
}
module.exports=(data,R,B)=>{
 let totals={},diagnosis={},flows={}
 for(let g of strata){
 let v=data.V.filter(w=>match(w,g)),metrics=summary(v)
 totals[g]={n:v.length,originalN:B[g].originalN,metrics}
 diagnosis[g]=bias(data.diagnostics.filter(x=>match(x,g)))
 flows[g]=obj(['ge4','eq5'],k=>flow(v,k))
 for(let k of K)for(let e of effects)near(metrics[k].contrast[e].mean,B[g].metrics[k][e].mean.point)
 }
 for(let [k,num] of [['ge4',4],['eq5',5]]){
 let v=data.V.filter(x=>!x.different[k].equal)
 flows['postDraw'+num]={G1:v.filter(t=>t.flow[k].r15=='G1').length,G2:v.filter(t=>t.flow[k].r15=='G2').length,issues:v.map(t=>t.issue)}
 }
 return {totals,diagnosis,flows,tests:tests(R,B)}
}
