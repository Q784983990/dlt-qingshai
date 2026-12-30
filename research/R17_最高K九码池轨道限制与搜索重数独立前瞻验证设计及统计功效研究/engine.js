const {plan,templates,calibrate,tilt,seq,rng,eq,assert,near,sum,avg}=require('./model')
function estim(k,n){
 let p=k/n,z=1.95996398454,r=z*z/n,a=(p+r/2)/(1+r),b=z*Math.sqrt(p*(1-p)/n+r/(4*n))/(1+r)
 return {rejections:k,p,mcSE:Math.sqrt(p*(1-p)/n),mc95:[Math.max(0,a-b),Math.min(1,a+b)]}
}
function simulate(rows,spec){
 const {key,period,block,B,limit,seed,target,kind}=spec,T=templates(rows,key,period),base=templates(rows,key).summary,alpha=plan.alpha[key],cut=Math.log(1/alpha),looks=plan.looks.filter(x=>x<=limit),L=looks.length,Q=plan.anchors.length,F=L+Q,raw=T.raw,n=raw.length,params=calibrate(T,target)
 const lambdas=plan.anchors.concat(looks).map(x=>Math.sqrt(2*cut/(x*base.variance)))
 const draws=[],blocks=[],starts=[0],valid=[0],idx=[],psi=[new Float64Array(F)]
 let kl=0,mean=0
 for(let t of raw){
 if(t?.info){
 let a=tilt(t,params.theta),s=0,cdf=Float64Array.from(a.prob,p=>s+=p)
 near(s,1);cdf[cdf.length-1]=1;kl+=a.kl;mean+=a.mean
 draws.push({cdf,values:Float64Array.from(t.values)})
 let prev=psi.at(-1);psi.push(Float64Array.from(lambdas,(l,j)=>prev[j]+tilt(t,l).psi))
 }
 }
 // Rotate raw starts including empty windows; each block lists informative offsets and prefix normalizers.
 const infos=draws.length
 for(let i=0;i<n*2;i++){
 let t=raw[i%n]
 valid.push(valid.at(-1)+(t?1:0));starts.push(starts.at(-1)+(t?.info?1:0))
 if(t?.info)idx.push(valid.at(-1))
 }
 for(let j=0;j<infos;j++)psi.push(Float64Array.from(psi[j+1],(z,k)=>z+psi[infos][k]))
 let vtot=0,ktot=0
 for(let i=0;i<n;i++){
 let lo=starts[i],hi=starts[i+block],size=valid[i+block]-valid[i]
 let p=Float64Array.from(psi[hi],(y,k)=>y-psi[lo][k])
 blocks.push({lo,hi,size,p,offset:valid[i]});vtot+=size
 }
 near(vtot/n,block*T.summary.n/n)
 let rs=rng(seed),ru=rng(seed^0x9e3779b9),counts=looks.map(N=>({N,fx:0,sq:0,info:0,none:0,gross:0,tot:0,sqtot:0,ev:0}))
 let cum=new Float64Array(F),logs=new Float64Array(Q)
 // Binary lookup by scalar contrast; tied h vectors are merged exactly.
 for(let rep=0;rep<B;rep++){
 cum.fill(0)
 let S=0,m=0,empty=0,informative=0,hit=false,go=0
 while(go<L){
 let ix=(rs()*n)|0
 if(kind==='feedback'){
 let second=(rs()*n)|0,a=blocks[ix],b=blocks[second]
 if(S>=0?b.hi-b.lo>a.hi-a.lo:b.hi-b.lo<a.hi-a.lo)ix=second
 }
 let {lo,hi,size,p,offset}=blocks[ix]
 if(!size){empty+=block;continue}
 let stop=m+size,from=lo
 while(go<L&&looks[go]<=stop){
 let end=offset+looks[go]-m,to=from
 while(to<hi&&idx[to]<=end)to++
 for(let j=from;j<to;j++){
 let {cdf,values}=draws[j%infos],u=ru(),a=0,b=cdf.length-1
 while(a<b){let mid=(a+b)>>1;if(u<cdf[mid])b=mid;else a=mid+1}
 S+=values[a]
 }
 informative+=to-from;from=to
 let row=counts[go],fixed=go+Q
 row.fx+=lambdas[fixed]*S-cum[fixed]-(psi[to][fixed]-psi[lo][fixed])>=cut
 if(!hit){
 let max=-Infinity
 for(let k=0;k<Q;k++){logs[k]=lambdas[k]*S-cum[k]-(psi[to][k]-psi[lo][k]);max=Math.max(max,logs[k])}
 let weight=0;for(let l of logs)weight+=Math.exp(l-max)
 hit=max+Math.log(weight/Q)>=cut
 }
 row.sq+=hit;row.none+=informative===0;row.info+=informative
 let consumed=looks[go]-m,rawUsed=consumed
 while(valid[ix+rawUsed]-valid[ix]<consumed)rawUsed++
 row.gross+=m+empty+rawUsed
 row.tot+=S;row.sqtot+=S*S
 go++
 }
 if(go>=L)break
 for(let j=from;j<hi;j++){
 let {cdf,values}=draws[j%infos],u=ru(),a=0,b=cdf.length-1
 while(a<b){let mid=(a+b)>>1;if(u<cdf[mid])b=mid;else a=mid+1}
 S+=values[a]
 }
 informative+=hi-from
 if(hi>lo){
 for(let k=0;k<Q;k++)cum[k]+=p[k]
 for(let k=Q+go;k<F;k++)cum[k]+=p[k]
 }
 m=stop;empty+=block-size
 }
 }
 let curve=counts.map((t,i)=>({N:t.N,fixed:estim(t.fx,B),sequential:estim(t.sq,B),avgInformative:t.info/B,zeroInformation:t.none/B,rawMean:t.gross/B,meanEffect:t.tot/(B*t.N),effectSD:Math.sqrt(Math.max(0,t.sqtot/B-(t.tot/B)**2))/t.N}))
 return {spec,params,templates:T.summary,alpha,curve}
}
module.exports={simulate,estim}
