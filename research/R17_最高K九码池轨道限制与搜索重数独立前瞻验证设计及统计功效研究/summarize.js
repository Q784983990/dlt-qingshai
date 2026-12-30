const {plan,names,read,save,fs}=require('./model')
function derive(v){
let sizes=[],mde=[],cal=[],csv=['id,N,B,meanEffect,rawMean,avgInformative,zeroInformation,fixed,SEfixed,sequential,SEseq']
for(let t of v){
 let {spec:s,params:p,curve:c,alpha:a}=t
 for(let r of c)csv.push([s.id,r.N,s.B,r.meanEffect,r.rawMean,r.avgInformative,r.zeroInformation,r.fixed.p,r.fixed.mcSE,r.sequential.p,r.sequential.mcSE].join(','))
 if(!p.target)cal.push({id:s.id,alpha:a,curve:c})
 if(!['main','period'].includes(s.kind))continue
 for(let method of ['fixed','sequential'])for(let y of plan.targets){
 let i=c.findIndex(r=>r[method].p>=y),r=c[i]
 sizes.push({id:s.id,method,y,effect:p.target,first:r?.N??null,previous:c[i-1]?.N??null,estimate:r?.[method]??null,lowerWilsonCross:c.find(x=>x[method].mc95[0]>=y)?.N??null,limit:c.at(-1).N,status:!p.target?'null':r?'grid':'not reached',necessaryN:p.target?Math.max(1,Math.ceil((y*Math.log(y/a)+(1-y)*Math.log((1-y)/(1-a)))/p.kl)-32):null})
 }
}
for(let key of names)for(let N of plan.requested)for(let method of ['fixed','sequential'])for(let y of plan.targets){
 let g=v.filter(t=>t.spec.key===key&&['main','mde'].includes(t.spec.kind)).sort((a,b)=>a.params.target-b.params.target).map(t=>({x:t.params.target,...t.curve.find(r=>r.N===N)[method]}))
 let i=g.findIndex(z=>z.p>=y),lo=g[i-1]||g.at(-1),hi=g[i]||null
 mde.push({key,N,method,y,lo,hi,estimate:hi?lo.x+(hi.x-lo.x)*(y-lo.p)/(hi.p-lo.p):null})
}
return {sample_sizes:sizes,mde,null_calibration:cal,csv:csv.join('\n')+'\n'}
}
if(require.main===module)for(let [n,v] of Object.entries(derive(read('R17_power_curves.json'))))if(n==='csv')fs.writeFileSync('R17_power_curve.csv',v);else save(n,v)
module.exports=derive
