const {plan,avg,sum,eq,near,assert}=require('./input')
module.exports=(h,s)=>{
 let ids=new Map()
 for(let g of ['all','early','late']){
 let v=h.V.filter(w=>g=='all'||w.segment==g),de=s.between_within_decomposition[g],a=s.consensus_asymmetry[g],b=s.block_bootstrap[g],c=h.classes.filter(t=>t.members.length>1&&(g=='all'||t.segment==g))
 eq(v.length,{all:1486,early:740,late:746}[g])
 let check=(x,y)=>x==null||y==null?eq(x,y):near(x,y)
 for(let k of ['B','D','between','within','fullMean','fullWithin']){
 let vals=v.map(t=>t[k]);near(sum(vals),de[k].sum.point);near(avg(vals),de[k].mean.point);near(de[k].sd**2,(sum(vals.map(x=>x*x))-avg(vals)**2*v.length)/(v.length-1))
 }
 near(de.covariance,(de.B.sd**2-de.between.sd**2-de.within.sd**2)/2)
 for(let [i,t] of a.deltaBins.entries()){
 let z=c.filter(x=>x.delta<=t.upper&&(!i||x.delta>plan.deltaUpper[i-1]))
 eq(z.length,t.count);near(t.share,z.length/c.length)
 near(t.windowShare,sum(z.map(y=>1/v.find(w=>w.issue==y.issue).multi))/v.filter(x=>x.multi).length)
 }
 for(let k of ['K1','K2','K3']){
 let x=s.core_classification[g][k],z=v.filter(w=>w.core[k].n)
 eq(x.exposures,sum(z.map(w=>w.core[k].n)));eq(x.hits,sum(z.map(w=>w.core[k].hits)));eq(x.window.comparableN,z.length)
 check(x.rate,x.exposure.mean.point);check(x.window.mean.point,avg(z.map(w=>w.core[k].hits/w.core[k].n)))
 }
 for(let kind of ['all','E','N']){
 let t=s.L4_decomposition[g][kind],windows=[],groups=[],total=0,weight=0,count=0,original=0
 for(let w of v){
 let z=h.paired.find(x=>x.issue==w.issue).items
 if(z.length)original++
 let gr=new Map()
 for(let x of z)if(kind=='all'||x.kind==kind){
 let r=gr.get(x.key)||[0,0];r[0]+=x.diff;r[1]++;gr.set(x.key,r);total+=x.diff;count++;weight+=x.diff*x.weight
 }
 let d=[...gr.values()].map(([a,b])=>a/b);groups.push(...d);if(d.length)windows.push(avg(d))
 }
 eq([count,groups.length,windows.length],[t.pairs,t.groups,t.windows]);check(count?total/count:null,t.pair.mean.point);check(avg(groups),t.group.mean.point);check(avg(windows),t.window.mean.point);near(weight/original,t.additive.mean.point)
 }
 for(let [key,x] of Object.entries(b)){
 if(!key.endsWith('Pair')&&!key.endsWith('Group')&&!key.endsWith('Exposure')){
 let z=v.map(t=>t[key]).filter(y=>y!=null);eq(z.length,x.comparableN);check(avg(z),x.mean.point)
 }
 eq(x.effectiveB+x.failed,10000)
 }
 for(let k of ['L4E','L4N','K1','K2','K3'])ids.set(g+'.block.'+k,b[k].p)
 for(let k of ['uniform.within','uniform.between','uniform.fullWithin','fixed.within','fixed.fullWithin']){
 if(g=='all'&&k.endsWith('.within'))continue
 ids.set(g+'.'+k,s.conditional_reference.segments[g][k].twoSided)
 }
 }
 eq(ids.size,28);eq(s.exploratory_tests.length,28)
 let last=0,prev=0
 for(let [i,x] of s.exploratory_tests.entries()){
 assert(ids.has(x.id)&&x.p>=prev);eq(x.p,ids.get(x.id));ids.delete(x.id);prev=x.p;last=Math.min(1,Math.max(last,(28-i)*x.p));near(last,x.holm)
 }
 eq(ids.size,0)
}
