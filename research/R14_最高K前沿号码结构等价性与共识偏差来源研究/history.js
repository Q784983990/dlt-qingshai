const {avg,sum,stats,seq,assert,eq,near,obj}=require('./input')
function l4(v,w,rel,old,alt){
 let rows=old.filter(x=>x[3]!='tie'),expected=[]
 for(let x of v)for(let y of v)if(x.F>y.F&&y.F&&x.band==y.band&&String(x.roles)==String(y.roles)&&x.participation==y.participation&&x.distance==y.distance){
 let key=JSON.stringify([x.band,x.roles,x.participation,x.distance])
 expected.push([key,x.num,y.num,['neither','lowOnly','highOnly','both'][2*x.actual+Number(y.actual)],+x.actual,+y.actual])}
 let order=a=>a.map(x=>JSON.stringify(x)).sort();eq(order(rows),order(expected))
 let grouped=Object.groupBy(rows,x=>x[0]),G=Object.keys(grouped).length
 let items=rows.map(([key,high,low,tag,h,l])=>({key,high,low,tag,diff:h-l,kind:rel.get(high).has(low)?'E':'N',weight:1/G/grouped[key].length}))
 let summary=obj(['all','E','N'],k=>{
 let t=items.filter(o=>k=='all'||k==o.kind),groups=Object.values(Object.groupBy(t,o=>o.key)),d=groups.map(g=>avg(g.map(x=>x.diff)))
 let contribution=G?sum(t.map(o=>o.diff*o.weight)):null
 if(alt&&G)near(contribution,avg(Object.values(grouped).map(z=>sum(z.map(y=>(k=='all'||(rel.get(y[1]).has(y[2])?'E':'N')==k)?y[4]-y[5]:0))/z.length)))
 return {pairs:t.length,groups:d.length,groupSum:sum(d),mean:avg(d),contribution}
 })
 if(G){near(summary.all.mean,w.pairL4);near(summary.E.contribution+summary.N.contribution,w.pairL4)}else eq(w.pairL4,null)
 return {issue:w.issue,items,summary}
}
const columns=['a','b','Qa','Qb','intersection','onlyA','onlyB','equivalent','sameBand','sameRoles','sameRoleParticipationVector','sameParticipation','samePosition','sameDistance']
function history(input,alt,emit){
 let {src,w,L4}=input,W=[],V=[],raw=[],orders=[],paired=[],classes=[],cores=[]
 for(let [i,t] of w.entries()){
 let {issue,segment,actual}=t
 if(t.empty){W.push({issue,segment,empty:true});continue}
 let v=src.pre.get(issue),P=src.pools.get(issue).frontier,z=require('./structure')(src.a,i,t,v,P,alt),{info,bar,star,rel,seedCounts}=z
 let S=sum(actual.map(n=>v[n-1].C)),Sstar=sum(actual.map(n=>star[n])),H=actual.filter(n=>v[n-1].F).length,U=v.filter(x=>x.F).length
 let between=sum(actual.map(n=>bar[n]))-9*H/U,within=sum(actual.map(n=>v[n-1].C-bar[n])),fullWithin=S-Sstar,fullMean=Sstar-9/7
 near(t.B,between+within);near(t.D,fullMean+fullWithin);near(S,t.S)
 if(alt){
 let a=0,b=0
 for(let g of z.classes){for(let members of [g.positive,g.members]){
 if(!members.length)continue
 let obs=members.filter(n=>actual.includes(n)),d=(sum(obs.map(n=>v[n-1].F))-obs.length*avg(members.map(n=>v[n-1].F)))/P.length
 if(members===g.positive)a+=d;else b+=d
 }}
 near(a,within);near(b,fullWithin)
 }
 let matched=z.pairs.filter(p=>p[9]&&p[11]&&p[13]);info.sameConditions=matched.length;info.sameConditionsEquivalent=matched.filter(p=>p[7]).length;info.sameBandConditions=matched.filter(p=>p[8]).length;info.sameBandConditionsEquivalent=matched.filter(p=>p[7]&&p[8]).length;let r=l4(v,t,rel,L4.get(issue),alt);paired.push(r)
 let cv=obj(['K1','K2','K3'],k=>{let q=z.cores.filter(x=>x.type==k);return {n:q.length,hits:q.filter(x=>x.actual).length,rate:avg(q.map(x=>+x.actual))}})
 let multi=z.classes.filter(x=>x.members.length>1)
 let row={...info,segment,M:P.length,K:t.Kmax,U,H,S,B:t.B,D:t.D,between,within,Sstar,fullMean,fullWithin,L4:r.summary.all.mean,L4E:r.summary.E.mean,L4N:r.summary.N.mean,weightedE:r.summary.E.contribution,weightedN:r.summary.N.contribution,core:cv,K1:cv.K1.rate,K2:cv.K2.rate,K3:cv.K3.rate,delta:avg(multi.map(x=>x.delta)),classMean:avg(multi.map(x=>x.mean)),classVariance:avg(multi.map(x=>x.variance)),asymRate:avg(multi.map(x=>+!x.equal))}
 W.push(row);V.push(row)
 raw.push({row,classes:z.classes,v,bar,star})
 classes.push(...z.classes.map(g=>({...g,issue,segment,search:info.search})))
 cores.push(...z.cores.map(x=>({...x,issue,segment})))
 for(let p of z.pairs)if(p[7]){
 let x=v[p[0]-1],y=v[p[1]-1],diff=(x.F-y.F)/P.length
 orders.push({issue,segment,search:info.search,diff,center:Math.sign(y.distance-x.distance),position4:(x.pos==4)!=(y.pos==4),seed:info.search=='E'?null:seedCounts[x.num]-seedCounts[y.num],sameRoleCount:p[9]&&p[11],sameVector:p[10]})
 }
 emit('legal_frontier',{issue,legalSets:z.legal,frontier:P,K:t.Kmax,seeds:z.seeds})
 emit('equivalence_pairs',{issue,columns,rows:z.pairs})
 emit('equivalence_classes',{issue,classes:z.classes,inactive:info.inactive,numbers:v.map(x=>({num:x.num,F:x.F,consensus:x.C,bar:bar[x.num],star:star[x.num],seedCount:info.search=='E'?null:seedCounts[x.num],band:x.band,pos:x.pos,roles:x.roles,participation:x.participation,roleCounts:x.roleCounts}))})
 emit('frontier_symmetry',{...info,M:P.length})
 emit('swap_validation',{issue,columns:['a','b','original','present','missing','changed','K','preserved','closed'],rows:z.swaps})
 emit('L4_pair_details',r);emit('core_details',{issue,rows:z.cores})
 }
 W.forEach(x=>emit('perwindow',x))
 eq([W.length,V.length,orders.length,sum(paired.map(x=>x.items.length)),V.filter(x=>x.L4!=null).length,cores.length,cores.filter(x=>x.actual).length],[1490,1486,sum(V.map(x=>x.equivalent)),4199,1431,7173,1092])
 near(avg(V.map(x=>x.L4).filter(x=>x!=null)),.018611693)
 return {W,V,raw,orders,paired,classes,cores}
}
module.exports=history

