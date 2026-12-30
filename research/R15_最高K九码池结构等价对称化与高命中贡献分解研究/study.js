const {input,eq,near,assert,sum,seq,obj,plan,rng}=require('./base'),{classes,distribution,choose,auditOrbit}=require('./orbit')
const keys=plan.measures,measures=p=>({mean:sum(p.map((x,j)=>x*j)),ge3:sum(p.slice(3)),ge4:p[4]+p[5],eq5:p[5]})
function effects(o){
 return obj(keys,k=>{
 let [b,f,s,m,t]=['B0','B1','B1S','M0','M0S'].map(a=>o[a][k])
 let y={total:m-b,front:f-b,occupancy:s-b,frontIdentity:f-s,decision:m-f,m0Occupancy:t-b,m0Identity:m-t,decisionOccupancy:t-s,decisionIdentity:(m-t)-(f-s)}
 identities(y);return y
 })
}
function identities(y,tol=1e-9){
 assert(Math.abs(y.total-y.occupancy-y.frontIdentity-y.decision)<tol&&Math.abs(y.total-y.m0Occupancy-y.m0Identity)<tol&&Math.abs(y.decision-y.decisionOccupancy-y.decisionIdentity)<tol)
}
function build(alt=false){
 let {src,old,history,legal,classes:C,pairs,audit}=input(),W=[],raw=[],allPools=[],cases={ge4:[],eq5:[]},details=[],iValid=0
 let random=rng(plan.orbitAudit.seed),checks={completeVectors:0,exhaustivePools:0,largeVectors:0,randomPools:0}
 for(let [i,w] of src.W.entries()){
 let {issue,segment,actual}=w
 eq(old[i].issue,issue);eq(history[i].issue,issue);eq(history[i].segment,segment);eq(segment,i<741?'early':'late');assert(issue<='26147')
 if(w.empty){eq(history[i].empty,true);W.push({issue,segment,empty:true});continue}
 let j=iValid++;for(let file of [legal,C,pairs])eq(file[j].issue,issue)
 let {groups,inactive,P,K,count}=classes(src,i,w,legal[j],C[j],pairs[j],alt)
 let M=P.length,n=groups.map(g=>g.length),h=groups.map(g=>g.filter(x=>actual.includes(x)).length),inactiveActual=actual.filter(x=>inactive.includes(x))
 eq(sum(h)+inactiveActual.length,5)
 let map=new Map(),m0=P.findIndex(p=>String(p)==String(w.m0Pool)),N=Array(6).fill(0),owner=new Map()
 groups.forEach((g,t)=>g.forEach(x=>owner.set(x,t)));assert(m0>=0)
 let pools=P.map((p,index)=>{
 let r=groups.map(g=>g.filter(x=>p.includes(x)).length)
 if(alt){let z=n.map(()=>0);p.forEach(x=>z[owner.get(x)]++);eq(r,z)}
 eq(sum(r),9);let key=r.join(),hit=p.filter(x=>actual.includes(x)).length;N[hit]++
 if(!map.has(key)){
 let z=distribution(n,r,h,alt);if(alt)auditOrbit(groups,r,z,actual,K,w.Kmax,random,checks)
 map.set(key,{id:map.size,r,...z,multiplicity:0})
 }
 let a=map.get(key);a.multiplicity++;assert(a.counts[hit]>0)
 let q={issue,index,pool:p,K:w.Kmax,m0:index==m0,hit,vector:a.id,n,r,h,size:a.size,counts:a.counts,probabilities:a.probabilities,mean:a.mean,ge3:sum(a.probabilities.slice(3)),ge4:sum(a.probabilities.slice(4)),eq5:a.probabilities[5],weight:1/M}
 allPools.push(q);return q
 })
 let vectors=[...map.values()].map(x=>({...x,weight:x.multiplicity/M}))
 near(sum(vectors.map(x=>x.weight)),1);assert(vectors.every(x=>x.multiplicity<=x.size))
 let b0=seq(6).map(x=>choose(9,x)*choose(26,5-x)/choose(35,5)),b1=N.map(t=>t/M),s=seq(6).map(i=>sum(vectors.map(v=>v.weight*v.probabilities[i]))),m=seq(6).map(x=>+(x==pools[m0].hit)),t=pools[m0].probabilities
 if(alt)for(let k=0;k<6;k++)near(s[k],sum(pools.map(x=>x.counts[k]/x.size))/M)
 let pmf={B0:b0,B1:b1,B1S:s,M0:m,M0S:t},scores=obj(Object.keys(pmf),k=>measures(pmf[k])),diff=effects(scores)
 for(let p of Object.values(pmf)){near(sum(p),1);assert(p.every(x=>x>=0&&x<=1+1e-12))}
 near(scores.B1.mean,old[i].S);near(scores.B1S.mean,history[i].Sstar);near(diff.mean.frontIdentity,history[i].fullWithin);near(diff.mean.occupancy,history[i].fullMean)
 eq(pools[m0].hit,w.m0Hit)
 let row={issue,segment,actual,M,K:w.Kmax,m0Index:m0,m0Hit:w.m0Hit,n,h,inactiveActual,pmf,scores,diff}
 for(let k of [4,5]){
 let key=k==4?'ge4':'eq5',hits=sum(N.slice(k)),support=vectors.some(v=>sum(v.r.map((r,j)=>Math.min(r,h[j])))>=k)
 eq(support,scores.B1S[key]>0);assert(!hits||support);eq(hits,w['J'+k]);near(scores.B1[key],w['s'+k]);eq(scores.M0[key],w['Y'+k])
 let group=hits?'G1':support?'G2':'G3'
 row['success'+k]=hits;row['group'+k]=group
 if(support)cases[key].push({issue,segment,actual,M,K:w.Kmax,m0Index:m0,m0Hit:w.m0Hit,groups,n,h,inactiveActual,vectors,group,originalHits:hits,originalRatio:hits/M,originalSuccessIndices:pools.filter(p=>p.hit>=k).map(p=>p.index),m0Vector:pools[m0].vector,B1S:scores.B1S[key],M0S:scores.M0S[key],frontIdentity:diff[key].frontIdentity,m0Identity:diff[key].m0Identity,pmf})
 }
 let zero=groups.flat().filter(x=>!P.some(p=>p.includes(x)))
 details.push({issue,groups,inactive,zeroActive:zero,n,h,inactiveActual,legalCount:legal[j].legalSets.length,equivalentPairs:count,frontier:P,K:w.Kmax,m0Index:m0,vectors})
 W.push(row);raw.push({row,groups,P})
 }
 let V=W.filter(w=>!w.empty)
 eq([W.length,V.length,allPools.length,sum(details.map(x=>x.legalCount)),sum(details.map(x=>x.groups.length)),sum(details.map(x=>x.equivalentPairs))],[1490,1486,33181,1218195,7924,47809])
 eq(W.filter(w=>w.empty).map(x=>x.issue),['21046','22043','25002','26147'])
 eq([cases.ge4.filter(x=>x.originalHits).length,sum(V.map(w=>w.success4)),sum(V.map(w=>w.success5))],[101,472,9])
 eq(cases.eq5.filter(x=>x.originalHits).map(x=>x.issue),['17039','19121','22022','22062','23003','26128','26129'])
 for(let [k,b,m] of [['ge4',22.42426575644334,25],['eq5',.42726198666601145,0]]){near(sum(V.map(w=>w.scores.B1[k])),b);eq(sum(V.map(w=>w.scores.M0[k])),m)}
 for(let [k,b] of [['front',56.696728],['occupancy',19.131676],['frontIdentity',37.565052]])assert(Math.abs(sum(V.map(w=>w.diff.mean[k]))-b)<1e-6)
 return {audit,W,V,raw,allPools,cases,details,checks}
}
module.exports={build,identities,measures}
