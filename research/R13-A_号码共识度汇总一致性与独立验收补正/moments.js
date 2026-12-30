const {assert,eq,near,avg,sum,obj,sims,stages,select}=require('./base')
function ranges(w,rows,P){
 let M=P.length,v={}
 function add(key,x,variance,min,max){
 assert(min-1e-9<=x&&max+1e-9>=x&&variance>=-1e-12)
 v[key]={x,variance,min,max}
 }
 for(let key of ['D','B']){
 let all=key=='D',freq=rows.filter(x=>all||x.F>0).map(x=>x.C).sort((a,b)=>a-b),n=freq.length,h=all?5:w.H,center=9*h/n
 let variance=h*(n-h)/n/(n-1)*(sum(freq.map(x=>x*x))-81/n)
 near(variance,all?w.varS:w.varB)
 let observed=sum(rows.filter(t=>t.actual).map(t=>t.C))-center;near(observed,w[key])
 add(key,observed,variance,sum(freq.slice(0,h))-center,sum(freq.slice(n-h))-center)
 }
 if(!w.I4)return v
 // Generate exactly the union of wins via pool subsets rather than the original full draw sweep.
 let maskCounts=new Map()
 for(let pool of P){
 let bits=pool.map(n=>2**(n-1))
 for(let i=0;i<6;i++)for(let j=i+1;j<7;j++)for(let h=j+1;h<8;h++)for(let l=h+1;l<9;l++){
 let base=bits[i]+bits[j]+bits[h]+bits[l]
 for(let n=1;n<=35;n++){
 let inside=pool.includes(n);if(inside&&n<=pool[l])continue
 let u=base+2**(n-1);maskCounts.set(u,(maskCounts.get(u)||0)+(inside?65537:1))
 }
 }}
 let total=sum(rows.filter(t=>t.m0).map(t=>t.F)),cases={4:[],5:[]},miss=[]
 for(let [mask,z] of maskCounts){
 let f=0,h=0,t=0
 for(let i=0;mask;i++,mask=Math.floor(mask/2))if(mask%2){let x=rows[i];f+=x.F;if(x.m0){h++;t+=x.F}}
 cases[4].push([f/M,(z%65536)/M]);if(z>=65536)cases[5].push([f/M,(z>>>16)/M])
 if(h<4)miss.push(((f-t)/(5-h)-(total-t)/(9-h))/M)
 }
 function centered(key,data,observed){
 let center=avg(data),variance=avg(data.map(y=>(y-center)**2))
 add(key,observed-center,variance,Math.min(...data)-center,Math.max(...data)-center)
 return {center,variance}
 }
 for(let k of [4,5]){
 eq(cases[k].length,w['L'+k]);if(!w['I'+k])continue
 let z=cases[k],x=centered('S'+k,z.map(t=>t[0]),w.S),y=centered('density'+k,z.map(t=>t[1]),w['s'+k]),c=w['conditional'+k],cov=avg(z.map(([a,b])=>(a-x.center)*(b-y.center)))
 eq(c.n,z.length);near(x.center,c.meanS);near(y.center,c.meanDensity);near(y.center,w['d'+k]);near(x.variance,c.varS);near(y.variance,c.varDensity);near(cov,c.cov)
 let beta=x.variance<1e-20?0:cov/x.variance
 eq(c.zeroVariance,x.variance<1e-20);near(c.beta,beta);near(w['condS'+k],w.S-x.center);near(w['condLin'+k],beta*(w.S-x.center));near(w['condRest'+k],w['s'+k]-y.center-w['condLin'+k])
 }
 if(w.G4=='G41'){
 let m=centered('G41',miss,w.missGap);eq(miss.length,w.missReference.n);near(m.center,w.missReference.expected);near(m.variance,w.missReference.variance);near(v.G41.x,w.missDelta)
 }
 return v
}
module.exports=({v,pre,pools},ref)=>{
 let by=v.map(w=>({segment:w.segment,x:ranges(w,pre.get(w.issue),pools.get(w.issue).frontier)})),N=200000
 eq(ref.replicates,N);eq(ref.seed,20261229);eq(ref.RNG,'mulberry32')
 let audit={},cal={}
 for(let g of stages){
 audit[g]={};cal[g]={}
 for(let k of sims){
 let a=select(by,g).map(t=>t.x[k]).filter(Boolean),n=a.length,point=avg(a.map(x=>x.x)),min=avg(a.map(x=>x.min)),max=avg(a.map(x=>x.max)),sd=Math.sqrt(sum(a.map(x=>x.variance)))/n,se=sd/Math.sqrt(N),z=ref.segments[g][k]
 eq(n,z.windows);near(point,z.observedMean);eq(Math.sign(point),Math.sign(z.observedMean))
 assert(Math.abs(z.referenceMean)<=6*se+1e-10)
 let [l,h]=z.reference95;assert(l>=min-1e-9&&h<=max+1e-9&&h>=l&&min<=1e-9&&max>=-1e-9)
 let p=z.twoSided;assert(p>=1/(N+1)&&p<=1);near(Math.round(p*(N+1)),p*(N+1));near(z.mcSE,Math.sqrt(p*(1-p)/N))
 cal[g][k]={analyticSD:sd,meanSE:se,observedSimulationMean:z.referenceMean}
 audit[g][k]={windows:n,observed:point,direction:Math.sign(point),nullCenter:0,attainable:[min,max],...cal[g][k],replay:z,pass:true}
 }
 }
 return {audit,cal}
}
