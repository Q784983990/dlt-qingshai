const {plan,K,strata,match,effects,seq,obj,avg,sum,near,rng,eq,assert}=require('./base')
const L=plan.length,N=plan.blocks
// Conditional on positive total denominator, integrate over the exact distribution of all other block counts.
function analytic(d,f,m){
 const freq=v=>{let a=Array(L+1).fill(0);for(let y of v)a[y]++;return a.map(x=>x/v.length)}
 let p=freq(d),q=freq(f)
 function conv(a,b){let c=Array(a.length+b.length-1).fill(0);for(let j=0;j<b.length;j++)if(b[j])for(let i=0;i<a.length;i++)c[i+j]+=a[i]*b[j];return c}
 let r=[1];for(let i=0;i<m-2;i++)r=conv(r,p)
 let t=conv(r,p),u=conv(t,p),w=conv(t,q),z=conv(r,q),prob=1-u[0]*q[0]
 const weights=(v,l,e)=>seq(l+1).map(k=>sum(v.map((x,j)=>k+j?x/(k+j)**e:0))/prob)
 let F=weights(w,L,1),T=weights(u,L,1),FF=weights(w,L,2),TT=weights(u,L,2),pair=weights(z,2*L,2),cross=weights(t,2*L,2)
 return (x,y)=>{
 let a=seq(L+1).map(()=>0),b=a.slice(),c=a.slice(),e=a.slice(),n=x.length
 for(let i=0;i<n;i++){a[d[i]]+=x[i]/n;b[f[i]]+=y[i]/n;c[d[i]]+=x[i]**2/n;e[f[i]]+=y[i]**2/n}
 let first=0,second=0
 for(let j=0;j<=L;j++){
 first+=m*a[j]*F[j]+b[j]*T[j];second+=m*c[j]*FF[j]+e[j]*TT[j]
 for(let k=0;k<=L;k++)second+=m*(m-1)*a[j]*a[k]*pair[j+k]+2*m*a[j]*b[k]*cross[j+k]
 }
 let total=(m*avg(x)+avg(y))/prob,secondTotal=(m*avg(x.map(y=>y*y))+avg(y.map(x=>x*x))+m*(m-1)*avg(x)**2+2*m*avg(x)*avg(y))/prob
 return [{analyticMean:total,analyticVariance:Math.max(0,secondTotal-total**2)},{analyticMean:first,analyticVariance:Math.max(0,second-first**2)}]
 }
}
function describe(v,point,law,metric){
 let n=v.length;assert(n>0)
 let simMean=avg(v),simVariance=avg(v.map(t=>(t-simMean)**2));v.sort((x,y)=>x-y)
 let degenerate=v.at(-1)-v[0]<1e-10,p=degenerate?1:(1+v.filter(t=>Math.abs(t-point)>=Math.abs(point)-1e-10).length)/(n+1)
 assert(Math.abs(law.analyticMean-simMean)<7*Math.sqrt(law.analyticVariance/n)+1e-8)
 return {point,...law,simMean,simVariance,p,mcSE:Math.sqrt(p*(1-p)/n),meanSE:Math.sqrt(law.analyticVariance/n),ci95:[v[Math.floor(.025*n)],v[Math.floor(.975*n)]],rare:metric=='eq5',degenerate}
}
module.exports=(W,alt)=>{
 let output={}
 for(let seg of plan.segments){
 let w=W.filter(x=>seg=='all'||x.segment==seg),n=w.length,allowed=n-L+1,m=Math.ceil(n/L)-1,last=n-m*L,r=rng(plan.seed),state=plan.seed
 function second(){state=(state+1831565813)>>>0;let t=Math.imul(state|1,state^(state>>>15));t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
 let starts=Uint16Array.from({length:N*(m+1)},()=>Math.floor(r()*allowed))
 if(alt)for(let s of starts)eq(s,Math.trunc(second()*allowed))
 function parts(a){
 let p=[0];for(let x of a)p.push(p.at(-1)+x)
 return [L,last].map(len=>seq(allowed).map(i=>{let x=p[i+len]-p[i];if(alt)near(x,sum(a.slice(i,i+len)));return x}))
 }
 function draw(a,b){
 let t=0;return seq(N).map(()=>{let s=0;for(let i=0;i<m;i++)s+=a[starts[t++]];return s+b[starts[t++]]})
 }
 for(let level of plan.strata){
 let key=seg+'.'+level,valid=w.map(t=>+(!t.empty&&match(t,key))),den=sum(valid),[d,f]=parts(valid),counts=draw(d,f),eff=counts.filter(x=>x>0),law=analytic(d,f,m)
 let block=output[key]={originalN:n,denom:den,effective:eff.length,invalid:N-eff.length,effMin:Math.min(...eff),effMax:Math.max(...eff),effMean:avg(eff),metrics:{}}
 for(let k of K){
 let sims={}
 block.metrics[k]=obj(effects,e=>{
 let a=w.map((t,i)=>valid[i]?t.delta[k][e]:0),[x,y]=parts(a),v=sims[e]=draw(x,y),[ls,lm]=law(x,y),s=sum(a)
 return {sum:describe(v.filter((t,i)=>counts[i]),s,ls,k),mean:describe(v.flatMap((t,i)=>counts[i]?[t/counts[i]]:[]),s/den,lm,k)}
 })
 for(let j=0;j<N;j++){
 let t=e=>sims[e][j]
 near(t('retained'),t('entry')+t('restriction')+t('multiplicity'));near(t('retained'),t('entry')+t('equalRestriction')+t('multiplicityEqual'))
 near(t('multiplicity'),t('equalOrbit')+t('multiplicityEqual'));near(t('total'),t('retained')+t('decision')+t('identity'))
 }
 }
 }
 }
 return output
}
