const {sum,mean,seq,near,mu,random,dict,segs}=require('./math'),{eq}=require('./source')
const N=200000,seed=20261229
function pop(x){x-=(x>>>1)&0x55555555;x=(x&0x33333333)+((x>>>2)&0x33333333);return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24}
function opportunities(w,v,pools){
 const f=[0,...v.map(x=>x.F)],m=[0,...v.map(x=>+x.m0)],M=pools.length,low=[],high=[]
 for(let p of pools){let a=sum(p.map(n=>2**(n-1)));low.push(a|0);high.push(Math.floor(a/2**32))}
 let out={4:[],5:[],miss:[]},total=sum(v.filter(x=>x.m0).map(x=>x.F))
 for(let e=5;e<=35;e++)for(let d=4;d<e;d++)for(let c=3;c<d;c++)for(let b=2;b<c;b++)for(let a=1;a<b;a++){
 let mask=2**(a-1)+2**(b-1)+2**(c-1)+2**(d-1)+2**(e-1),l=mask|0,r=Math.floor(mask/2**32),j=0,h=0
 for(let i=0;i<M;i++){let z=pop(l&low[i])+pop(r&high[i]);if(z>=4){j++;if(z==5)h++}}
 if(!j)continue
 let F=f[a]+f[b]+f[c]+f[d]+f[e],X=m[a]+m[b]+m[c]+m[d]+m[e]
 out[4].push([F/M,j/M]);if(h)out[5].push([F/M,h/M])
 if(X<4){let t=m[a]*f[a]+m[b]*f[b]+m[c]*f[c]+m[d]*f[d]+m[e]*f[e];out.miss.push(((F-t)/(5-X)-(total-t)/(9-X))/M)}
 }
 for(let k of [4,5])eq(out[k].length,w['L'+k])
 return out
}
function moment(z){
 let n=z.length,x=mean(z.map(t=>t[0])),y=mean(z.map(t=>t[1])),vx=sum(z.map(t=>(t[0]-x)**2))/n,vy=sum(z.map(t=>(t[1]-y)**2))/n,c=sum(z.map(t=>(t[0]-x)*(t[1]-y)))/n
 return {n,meanS:x,meanDensity:y,varS:vx,varDensity:vy,cov:c,beta:vx<1e-20?0:c/vx,zeroVariance:vx<1e-20}
}
function summarize(a,point,n){
 let v=Float64Array.from(a,x=>x/n).sort(),p=(1+v.reduce((s,x)=>s+(Math.abs(x)>=Math.abs(point)-1e-10),0))/(N+1)
 return {windows:n,observedMean:point,referenceMean:mean(v),reference95:[v[5000],v[195000]],twoSided:p,mcSE:Math.sqrt(p*(1-p)/N)}
}
function simulate(rows,pre,pools){
 let rng=random(seed),out={seed,RNG:'mulberry32',replicates:N,order:'timeline, D then B then S4,density4,S5,density5,G41 per window',segments:{}},arr={},obs={}
 for(let g of ['early','late']){arr[g]={};obs[g]={}}
 function register(g,key,val){(obs[g][key]??=[]).push(val);return arr[g][key]??=new Float64Array(N)}
 for(let w of rows){
 let v=pre.get(w.issue),g=w.segment
 for(let key of ['D','B']){
 let all=key=='D',values=Int32Array.from(v.filter(x=>all||x.F).map(x=>x.F)),n=values.length,h=all?5:w.H,t=register(g,key,w[key]),center=9*h/n
 for(let b=0;b<N;b++){let s=0;for(let i=0;i<h;i++){let j=i+Math.floor(rng()*(n-i)),x=values[j];values[j]=values[i];values[i]=x;s+=x}t[b]+=s/w.M-center}
 }
 if(!w.I4)continue
 let o=opportunities(w,v,pools.get(w.issue).frontier)
 for(let k of [4,5])if(w['I'+k]){
 let z=o[k],c=moment(z),dx=w.S-c.meanS,dy=w['s'+k]-c.meanDensity
 near(dy,w['R_density'+k]);w['conditional'+k]=c;w['condLin'+k]=c.beta*dx;w['condRest'+k]=dy-c.beta*dx;w['condS'+k]=dx
 let t=register(g,'S'+k,dx),u=register(g,'density'+k,dy)
 for(let b=0;b<N;b++){let j=Math.floor(rng()*z.length);t[b]+=z[j][0]-c.meanS;u[b]+=z[j][1]-c.meanDensity}
 }
 if(w.G4=='G41'){
 let z=o.miss,c=mean(z);w.missReference={n:z.length,expected:c,variance:mean(z.map(x=>(x-c)**2))};w.missDelta=w.missGap-c
 let t=register(g,'G41',w.missDelta);for(let b=0;b<N;b++)t[b]+=z[Math.floor(rng()*z.length)]-c
 }
 }
 for(let g of segs)out.segments[g]=dict(Object.keys(arr.early),key=>{
 let v=g=='all'?Float64Array.from(arr.early[key],(x,i)=>x+arr.late[key][i]):arr[g][key],p=g=='all'?obs.early[key].concat(obs.late[key]):obs[g][key]
 return summarize(v,mean(p),p.length)
 })
 return out
}
module.exports={simulate,opportunities,moment}

