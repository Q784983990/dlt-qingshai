// Independent raw-period stepping, no engine block prefixes or binary search.
const {rng,plan,templates,near,eq,sum}=require('./model')
module.exports=rows=>{
for(let spec of require('./R17_run')(rows).filter(j=>['main','feedback','period','sensitivity'].includes(j.kind))){
let j={...spec,B:16,limit:500},ref=require('./engine').simulate(rows,j),T=templates(rows,j.key,j.period),raw=T.raw,n=raw.length,R=rng(j.seed),U=rng(j.seed^0x9e3779b9),z=Math.log(1/ref.alpha),v=templates(rows,j.key).summary.variance
let L=plan.anchors.concat(ref.curve.map(t=>t.N)).map(N=>Math.sqrt(2*z/(N*v)))
let stats=ref.curve.map(()=>[0,0,0,0,0])
function block(){let start=Math.floor(R()*n);return Array.from({length:j.block},(_,i)=>raw[(start+i)%n])}
for(let r=0;r<j.B;r++){
 let m=0,g=0,s=0,h=0,i=0,c=L.map(()=>0),hit=false
 while(m<j.limit){
 let b=block()
 if(j.kind==='feedback'){let other=block(),I=a=>a.filter(t=>t?.info).length;if((I(other)-I(b))*(s>=0?1:-1)>0)b=other}
 for(let t of b){
 g++;if(!t)continue;m++
 if(t.info){
 h++
 let w=t.values.map((x,k)=>t.probs[k]*Math.exp(x*ref.params.theta)),u=U()*sum(w),k=0
 while(k<w.length-1&&u>=w[k])u-=w[k++]
 s+=t.values[k]
 L.forEach((l,a)=>c[a]+=Math.log(sum(t.values.map((x,k)=>t.probs[k]*Math.exp(l*x)))))
 }
 if(m===ref.curve[i].N){
 let e=L.map((l,a)=>Math.exp(l*s-c[a]))
 hit=hit||sum(e.slice(0,6))*ref.alpha>=6
 let q=stats[i];q[0]+=g;q[1]+=h;q[2]+=s;q[3]+=hit;q[4]+=e[6+i]*ref.alpha>=1;i++
 if(m===j.limit)break
 }
 }
 }
}
ref.curve.forEach((x,i)=>{let [g,h,s,a,b]=stats[i];eq([g,h,a,b],[x.rawMean*j.B,x.avgInformative*j.B,x.sequential.rejections,x.fixed.rejections]);near(s,x.meanEffect*j.B*x.N)})
}
}
