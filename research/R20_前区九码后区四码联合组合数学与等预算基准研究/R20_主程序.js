const {input,put,names,segments,titles,ids,obj,seq,sum,check}=require('./输入')
const {data,plan,audit}=input()
put('输入审计',audit)
function C(n,k){if(k<0||k>n)return 0;let z=1;for(let i=1;i<=k;i++)z=z*(n-i+1)/i;return z}
function ratio(num,den){
 let a=num,b=den;while(b)[a,b]=[b,a%b]
 return {num,den,fraction:num/a+'/'+den/a,p:num/den,pct:100*num/den}
}
function marginal(N,K,n){
 let den=C(N,n),counts=seq(n+1).map(x=>C(K,x)*C(N-K,n-x)),states=counts.map((c,x)=>({x,...ratio(c,den),cdf:ratio(sum(counts.slice(0,x+1)),den),tail:ratio(sum(counts.slice(x)),den),reverse:ratio(C(n,x)*C(N-n,K-x),C(N,K))}))
 let mean=sum(counts.map((c,i)=>c*i)),s2=sum(counts.map((c,i)=>c*i*i)),variance=ratio(s2*den-mean*mean,den*den)
 return {N,K,n,states,mean:ratio(mean,den),variance,sd:Math.sqrt(variance.p)}
}
const F=marginal(35,9,5),H=marginal(12,4,2),D=C(35,5)*66
function event(k){
 let r=ratio(k,D)
 return {...r,wait:D/k,E1486:1486*r.p,E1490:1490*r.p}
}
let cells=F.states.flatMap(f=>H.states.map(h=>({x:f.x,y:h.x,...event(f.num*h.num)})))
let J=obj(ids,(id,i)=>{
 let [x,y]=plan.thresholds[i],members=cells.flatMap((c,j)=>c.x>=x&&c.y>=y?[j]:[]),r=event(sum(members.map(j=>cells[j].num)))
 return {x,y,members,...r,mean:r.p,variance:r.p*(1-r.p),none:obj(plan.periods,n=>Math.exp(n*Math.log1p(-r.p))),within:obj(plan.periods,n=>-Math.expm1(n*Math.log1p(-r.p))),counts:obj(plan.periods,n=>[n*r.p,n*r.p*(1-r.p)])}
})
let front=C(35,9),back=C(12,4),cover=C(9,5)*C(4,2)
let space={frontDraw:C(35,5),frontPool:front,frontCover:C(9,5),backDraw:66,backPool:back,backCover:C(4,2),draws:D,pools:front*back,cover,overlap:seq(10).flatMap(a=>seq(5).map(b=>{let both=C(a,5)*C(b,2);return {a,b,both,union:2*cover-both}}))}
;[F,H,{den:D,cells,rows:F.states.map(x=>x.num*66),columns:H.states.map(x=>x.num*C(35,5)),covariance:0},J,space].forEach((v,i)=>put(titles[i],v))
const h=H.states.map(t=>t.p),fp=F.states.map(t=>t.p)
let labels=['均匀随机九码','原最高K前沿等权','完整等价类内对称化','前区历史实绩','M0所在向量类内对称化']
let rows=data.R15_perwindow.map(w=>{
 let base={issue:+w.issue,segment:w.segment,frontValid:!w.empty,backValid:true,common:!w.empty,H0:h}
 let joint=w.empty?null:obj(names,(name,i)=>{
 let p=w.pmf[name.replace('-','')],grid=p.flatMap(v=>h.map(t=>v*t))
 let q=obj(ids,k=>J[k].y===2&&J[k].x===0?h[2]:sum(J[k].members.map(j=>grid[j])))
 return {label:labels[i]+'＋后区条件随机期望',front:p,grid,J:q,delta:obj(ids,k=>name==='B0'||k==='J8'?0:q[k]-J[k].p)}
 })
 return {...base,joint}
})
put('逐期联合参考',rows.map(x=>JSON.stringify(x)).join('\n')+'\n')
let summary={},decomp={}
for(let g of segments){
 let all=rows.filter(w=>g==='all'||w.segment===g),a=all.filter(w=>w.common),N=a.length
 let objects=obj(names,k=>{
 let v=a.map(w=>w.joint[k]),front=seq(6).map(i=>sum(v.map(r=>r.front[i]))),grid=seq(18).map(i=>sum(v.map(r=>r.grid[i])))
 return {label:v[0].label,front,grid,gridMean:grid.map(x=>x/N),gridDelta:grid.map((x,i)=>k==='B0'?0:x-N*cells[i].p),J:obj(ids,j=>sum(v.map(r=>r.J[j]))),delta:obj(ids,j=>sum(v.map(r=>r.delta[j])))}
 })
 summary[g]={raw:all.length,back:all.length,front:N,common:N,empty:all.filter(w=>!w.common).map(w=>w.issue),backH0:h.map(p=>p*all.length),objects}
 decomp[g]=obj(names,k=>obj(ids,j=>{
 let {x,y}=J[j],frontBase=N*sum(fp.slice(x)),frontTotal=x?sum(objects[k].front.slice(x)):N,frontDelta=k==='B0'||!x?0:frontTotal-frontBase,backP=sum(h.slice(y)),scaled=frontDelta*backP,jointDelta=objects[k].delta[j]
 check(Math.abs(scaled-jointDelta)<1e-8,'scaling')
 return {frontTotal,frontBase,frontDelta,backP,scaled,jointDelta}
 }))
}
put('分段汇总',summary);put('联合差额分解',decomp)

