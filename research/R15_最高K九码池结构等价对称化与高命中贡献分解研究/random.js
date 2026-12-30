const {plan,seq,sum,avg,obj,rng,near,eq,assert}=require('./base'),{combinations,choose}=require('./orbit')
const metrics=plan.measures,keys=metrics.flatMap(k=>plan.effects.map(e=>k+'.'+e))
function table({row:w,groups,P},alt){
 const {h,M,m0Index}=w,options=groups.map((g,j)=>combinations(g,h[j])),size=options.reduce((p,q)=>p*q.length,1)
 const t=keys.map(()=>new Float64Array(size)),cnt=seq(M).map(()=>new Uint32Array(6)),numbers=seq(36).map((_,n)=>P.flatMap((p,i)=>p.includes(n)?[i]:[]))
 let i=0
 function walk(j,p){
 if(j<groups.length){for(let q of options[j])walk(j+1,p.concat(q));return}
 let hits=new Uint8Array(M)
 if(!alt){for(let n of p)for(let a of numbers[n])hits[a]++}
 else{let chosen=new Set(p);P.forEach((pool,index)=>{for(let n of pool)hits[index]+=chosen.has(n)})}
 let b=0,y=0,z=0,f=0,m=hits[m0Index]
 for(let a=0;a<M;a++){let x=hits[a];cnt[a][x]++;b+=x;y+=x>=3;z+=x>=4;f+=x==5}
 let vals=[b/M,m,y/M,+(m>=3),z/M,+(m>=4),f/M,+(m==5)]
 for(let a=0;a<8;a++)t[a][i]=vals[a]-w.scores[a%2?'M0S':'B1S'][metrics[a>>1]]
 i++
 }
 walk(0,[]);eq(i,size)
 return {t,size,cnt}
}
function summarize(v,point,denom,analytic,rare){
 let N=v.length,mean=avg(v),variance=sum(v.map(x=>(x-mean)**2))/N
 v.sort()
 let degenerate=analytic<1e-22,p=degenerate?1:(1+v.reduce((s,x)=>s+(Math.abs(x)>=Math.abs(point)-1e-10),0))/(N+1)
 assert(Math.abs(mean)<=6*Math.sqrt(analytic/N)+1e-10)
 assert(Math.abs(variance-analytic)<.05*analytic+1e-12)
 return {denom,point,nullMean:0,analyticVariance:analytic,simMean:mean,simVariance:variance,interval95:[v[Math.floor(.025*N)],v[Math.floor(.975*N)]],twoSided:p,mcSE:Math.sqrt(p*(1-p)/N),meanSE:Math.sqrt(analytic/N),effective:N,invalid:0,rare,degenerate}
}
module.exports=({raw,allPools},alt)=>{
 let N=plan.conditionalB,rand=rng(plan.seed),groups=obj(['early','late'],()=>keys.map(()=>new Float64Array(N))),moments=[],offset=0
 for(let rec of raw){
 let w=rec.row,{t,size,cnt}=table(rec,alt),dest=groups[w.segment],idx=new Uint32Array(N)
 for(let [j,c] of cnt.entries()){let u=allPools[offset+j];eq(u.issue,w.issue);for(let k=0;k<6;k++)eq(c[k]*u.size,u.counts[k]*size)}
 offset+=w.M
 for(let b=0;b<N;b++)idx[b]=Math.floor(rand()*size)
 let stats={}
 for(let k=0;k<8;k++){
 let z=t[k],a=dest[k],center=avg(z),variance=avg(z.map(x=>x*x));near(center,0)
 let [m,e]=keys[k].split('.'),min=Infinity,max=-Infinity
 for(let x of z){min=Math.min(min,x);max=Math.max(max,x)}
 let point=w.diff[m][e];assert(point>=min-1e-10&&point<=max+1e-10)
 stats[keys[k]]={center,variance,min,max}
 if(variance>1e-24)for(let j=0;j<N;j++)a[j]+=z[idx[j]]
 }
 moments.push({issue:w.issue,segment:w.segment,assignments:size,stats})
 }
 let segments=obj(plan.segments,g=>{
 let use=w=>g=='all'||g==w.segment,v=raw.filter(x=>use(x.row)),n=v.length
 return obj(keys,key=>{
 let k=keys.indexOf(key),[m,e]=key.split('.'),obs=v.map(x=>x.row.diff[m][e]),x=groups.early[k],y=groups.late[k],a=Float64Array.from(x,(val,i)=>(g=='all'?val+y[i]:g=='early'?val:y[i])/n)
 let vars=moments.filter(use).map(z=>z.stats[key].variance)
 return {...summarize(a,avg(obs),n,sum(vars)/n**2,m=='eq5'),variableN:vars.filter(x=>x>1e-22).length}
 })
 })
 return {moments,conditional:{N,seed:plan.seed,rng:plan.rng,order:plan.conditional,segments}}
}
