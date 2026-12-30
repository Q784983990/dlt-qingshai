const {plan,seq,sum,avg,obj,rng,near,eq,assert}=require('./base')
module.exports=(W,alt)=>{
 let out={},N=plan.blockB
 for(let g of plan.segments){
 let rows=W.filter(w=>g=='all'||g==w.segment),n=rows.length,L=plan.blockLen,K=Math.ceil(n/L),v=rows.filter(w=>!w.empty),u=v.length
 eq([n,u],{all:[1490,1486],early:[741,740],late:[749,746]}[g])
 let r=rng(plan.seed),state=plan.seed
 function rand2(){state=(state+1831565813)>>>0;let z=Math.imul(state|1,state^(state>>>15));z^=z+Math.imul(z^(z>>>7),z|61);return ((z^(z>>>14))>>>0)/2**32}
 let starts=Uint16Array.from({length:N*K},()=>Math.trunc((alt?rand2():r())*(n-L+1)))
 function boot(col){
 let p=[0];for(let x of col)p.push(p.at(-1)+x)
 let a=new Float64Array(N),cache={}
 if(alt)for(let len of [L,n-(K-1)*L])cache[len]=seq(n-L+1).map(i=>sum(col.slice(i,i+len)))
 for(let j=0;j<N;j++)for(let i=0;i<K;i++){let start=starts[j*K+i],l=Math.min(L,n-i*L);a[j]+=alt?cache[l][start]:p[start+l]-p[start]}
 return a
 }
 let counts=boot(rows.map(w=>+!w.empty)),valid=counts.filter(x=>x>0),B=valid.length
 function describe(A,point,rate,k){
 let a=Float64Array.from(A,(x,i)=>counts[i]?x/(rate?counts[i]:1):NaN).filter(Number.isFinite).sort()
 eq(a.length,B)
 let degenerate=!B||a.at(-1)-a[0]<1e-10,p=degenerate?1:(1+a.reduce((s,x)=>s+(Math.abs(x-point)>=Math.abs(point)-1e-10),0))/(B+1)
 return {point,bootstrapMean:avg(a),ci95:B?[a[Math.floor(B*.025)],a[Math.floor(B*.975)]]:null,degenerate,rare:k=='eq5',...(rate?{twoSided:p,mcSE:Math.sqrt(p*(1-p)/B)}:{})}
 }
 let metrics={}
 for(let k of plan.measures){
 let effects=Object.keys(v[0].diff[k]),samples={}
 metrics[k]=obj(effects,e=>{
 let a=samples[e]=boot(rows.map(x=>x.empty?0:x.diff[k][e])),point=sum(v.map(x=>x.diff[k][e]))
 return {sum:describe(a,point,false,k),mean:describe(a,point/u,true,k)}
 })
 for(let j=0;j<N;j++){let x=e=>samples[e][j];near(x('total'),x('occupancy')+x('frontIdentity')+x('decision'));near(x('total'),x('m0Occupancy')+x('m0Identity'));near(x('decision'),x('decisionOccupancy')+x('decisionIdentity'))}
 }
 out[g]={originalN:n,denom:u,effective:B,invalid:N-B,effRange:[Math.min(...valid),Math.max(...valid)],effMean:avg(valid),metrics}
 }
 return {N,seed:plan.seed,rng:plan.rng,length:33,circular:false,segments:out}
}
