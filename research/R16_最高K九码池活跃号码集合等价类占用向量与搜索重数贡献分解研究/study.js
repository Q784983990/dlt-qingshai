const {assert,eq,plan,seq,obj,sum,avg,near,choose,measures,inputs,K,methods,effects,hyper,identities}=require('./base')
const weights=['VE','VO','VM','VD'],same=(a,b)=>String(a)==String(b)
function compare(v,k,M){
 let a=v.map(x=>[BigInt(k=='mean'?sum(x.counts.map((c,i)=>c*i)):sum(x.counts.slice({ge3:3,ge4:4,eq5:5}[k]))),BigInt(x.O)])
 let equal=a.every(([n,d])=>n*a[0][1]===a[0][0]*d)
 let [p,q]=a[v.findIndex(x=>x.VD)],b=0n,c=1n
 a.forEach(([n,d],i)=>{b=b*d+n*BigInt(v[i].m)*c;c*=d})
 let delta=p*c*BigInt(M)-b*q
 return {equal,VDvsVM:delta>0n?'higher':delta<0n?'lower':'equal'}
}
function build(alt){
 let {data,seeds,cons,audit}=inputs(alt),W=[],V=[],activeRows=[],vectors=[],diagnostics=[],base=hyper(35,5).p,validation=data.checks
 let t=0
 for(let row of data.W){
 let {issue,segment,actual}=row
 if(row.empty){W.push({issue,segment,empty:true});continue}
 let detail=data.details[t],{groups,inactive,zeroActive,n,h,M:unused,frontier:P,m0Index}=detail,M=P.length,metadata=cons.slice(t*35,t*35+35),seed=seeds[t].seeds
 eq(seeds[t].issue,issue);eq(P,seeds[t].frontier);eq(row.M,M)
 let active=groups.flat().sort((a,b)=>a-b),a=active.length,H=sum(h)
 eq(new Set(active).size,a);eq(a,sum(n));eq(H,actual.filter(x=>active.includes(x)).length);eq(active.filter(i=>!metadata[i-1].F),zeroActive.slice().sort((a,b)=>a-b))
 eq(active,metadata.filter(x=>x.participation).map(x=>x.num))
 let rank=i=>10**(3-metadata[i-1].distance),score=p=>sum(p.map(rank)),order=(x,y)=>{for(let j=0;j<x.length;j++)if(x[j]!=y[j])return x[j]-y[j];return 0}
 let top=P.slice().sort((x,y)=>score(y)-score(x)||order(x,y))[0];eq(top,P[m0Index]);eq(top,metadata.filter(x=>x.m0).map(x=>x.num))
 let occ=p=>groups.map(g=>p.filter(i=>g.includes(i)).length)
 let seedVectors=seed.map(occ),poolVectors=P.map(occ),v=detail.vectors.map(o=>{
 let r=o.r,m=poolVectors.filter(x=>same(x,r)).length,O=n.reduce((p,N,i)=>p*choose(N,r[i]),1)
 eq([sum(r),m,O],[9,o.multiplicity,o.size]);assert(m>=1&&m<=O)
 let compatible=seedVectors.map((u,i)=>({u,p:seed[i]})).filter(x=>x.u.every((c,j)=>c<=r[j]))
 let orbitAvg=fn=>sum(groups.map((g,i)=>r[i]*avg(g.map(fn))))/9
 let features={logO:Math.log(O),retention:m/O,centerDistance:orbitAvg(i=>metadata[i-1].distance),centerScore:orbitAvg(rank),number:orbitAvg(i=>i),compatibleSeeds:seed.length?compatible.length:null,seedNumber:seed.length?avg(compatible.map(x=>avg(x.p))):null,expectedSeeds:seed.length?sum(compatible.map(x=>x.u.reduce((s,c,j)=>s*choose(r[j],c)/choose(n[j],c),1))):null}
 return {issue,id:o.id,r,m,O,retention:m/O,counts:o.counts,p:o.probabilities,scores:measures(o.probabilities),features,VD:+same(r,poolVectors[m0Index])}
 })
 let L=v.length,totalO=sum(v.map(x=>x.O)),A9=hyper(a,H),level=L==1?'single':'multi'
 eq(new Set(v.map(x=>x.r.join())).size,L);eq(sum(v.map(x=>x.m)),M);eq(sum(v.map(x=>x.VD)),1);assert(totalO<=A9.denom)
 for(let x of v){Object.assign(x,{VE:1/L,VO:x.O/totalO,VM:x.m/M});vectors.push(x)}
 let pmf={B0:base,A9:A9.p,M0:row.pmf.M0,B1:row.pmf.B1}
 for(let z of weights){
 near(sum(v.map(x=>x[z])),1);pmf[z]=seq(6).map(i=>sum(v.map(x=>x[z]*x.p[i])))
 }
 for(let z of methods){near(sum(pmf[z]),1);assert(pmf[z].every(p=>p>=0&&p<1+1e-12))}
 for(let i=0;i<6;i++){near(pmf.VM[i],row.pmf.B1S[i]);near(pmf.VD[i],row.pmf.M0S[i]);if(L==1)for(let z of weights)eq(pmf[z][i],pmf.VE[i])}
 let scores=obj(methods,z=>measures(pmf[z])),delta=obj(K,k=>{
 let y=obj(effects,e=>{let [x,z]=plan.contrasts[e];return scores[x][k]-scores[z][k]});identities(y);return y
 })
 for(let k of ['ge4','eq5'])if(H<(k=='ge4'?4:5))for(let z of methods.slice(1))eq(scores[z][k],0)
 let different=obj(K,k=>compare(v,k,M)),flow={}
 for(let [k,num] of [['ge4',4],['eq5',5]]){
 let stage=H<num?'outside':!scores.VO[k]?'lostOrbit':!scores.B1[k]?'lostFront':!scores.M0[k]?'lostDecision':'success'
 eq(scores.A9[k]>0,H>=num);assert(!scores.B1[k]||scores.VO[k]>0);assert(!scores.M0[k]||scores.B1[k]>0)
 flow[k]={stage,r15:row['group'+num]}
 }
 let w={issue,segment,level,a,H,L,M,totalO,Kmax:detail.K,actual,m0Index,chosen:v.find(x=>x.VD).id,A9,pmf,scores,delta,different,flow}
 W.push(w);V.push(w)
 activeRows.push({issue,active,inactive,zeroActive,groups,n,h,seedCount:seed.length,vectorByPool:poolVectors.map(r=>v.findIndex(x=>same(x.r,r)))})
 let tv=(x,y)=>sum(v.map(u=>Math.abs(u[x]-u[y])))/2,stats=obj(weights.slice(0,3),z=>{
 let hhi=sum(v.map(x=>x[z]**2)),max=Math.max(...v.map(x=>x[z]))
 return {hhi,effective:1/hhi,max,maxTies:v.filter(x=>x[z]==max).length,chosenWeight:v[w.chosen][z]}
 })
 let features=obj(Object.keys(v[0].features),f=>{
 let valid=v.every(x=>x.features[f]!=null);if(!valid)return null
 let d=obj(weights,z=>sum(v.map(x=>x[z]*x.features[f]))),val=d.VD
 return {...d,rankDescending:1+v.filter(x=>x.features[f]>val+1e-12).length,ties:v.filter(x=>Math.abs(x.features[f]-val)<1e-12).length}
 })
 diagnostics.push({issue,segment,level,L,M,totalO,retained:M/totalO,chosen:w.chosen,tv:{EO:tv('VE','VO'),EM:tv('VE','VM'),OM:tv('VO','VM')},stats,features,chosenRanks:obj(['m','O','retention'],f=>{let value=v[w.chosen][f];return {value,higher:v.filter(x=>x[f]>value).length,lower:v.filter(x=>x[f]<value).length,tied:v.filter(x=>x[f]==value).length}})})
 t++
 }
 eq([V.length,vectors.length,V.filter(x=>x.L==1).length],[1486,3946,595])
 for(let k of ['ge4','eq5']){
 let z=V.filter(w=>!w.different[k].equal);eq([z.length,z.filter(w=>w.flow[k].r15=='G1').length,z.filter(w=>w.flow[k].r15=='G2').length],k=='ge4'?[133,48,85]:[20,4,16])
 }
 return {W,V,audit,validation,activeRows,vectors,diagnostics}
}
module.exports=build

