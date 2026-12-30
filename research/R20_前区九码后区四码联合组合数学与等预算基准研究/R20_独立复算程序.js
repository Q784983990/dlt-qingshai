const {input,check,seq,sum,obj,names,ids,segments}=require('./输入')
function close(x,y){check(typeof x==='number'&&Math.abs(x-y)<1e-10,'source math')}
let pascal=[[1]]
for(let n=1;n<=35;n++)pascal.push(seq(n+1).map(k=>(pascal[n-1][k]||0)+(pascal[n-1][k-1]||0)))
const C=(n,k)=>pascal[n][k]||0
function frac(num,den){
 function gcd(a,b){return b===0?a:gcd(b,a%b)}
 let g=gcd(den,num)
 return {num,den,fraction:[num/g,den/g].join('/'),p:num/den,pct:num/den*100}
}
function marginal(N,n,K){
 let d=C(N,n),D=C(N,K),m=n*K/N,v=m*(1-K/N)*(N-n)/(N-1)
 let q=seq(n+1).map(x=>C(n,x)*C(N-n,K-x)),r=q.map(x=>Number(BigInt(x)*BigInt(d)/BigInt(D)))
 check(sum(r)===d&&sum(q)===D&&r.every((x,j)=>x*D===d*q[j]),'reverse law')
 let states=r.map((x,j)=>({x:j,...frac(x,d),cdf:frac(d-sum(r.slice(j+1)),d),tail:frac(d-sum(r.slice(0,j)),d),reverse:frac(q[j],D)}))
 return {N,K,n,states,mean:frac(Math.round(m*d),d),variance:frac(Math.round(v*d*d),d*d),sd:Math.sqrt(v)}
}
function theory(){
 let F=marginal(35,5,9),H=marginal(12,2,4),den=324632*66
 let event=num=>{let t=frac(num,den);return {...t,wait:1/t.p,E1486:t.p*1486,E1490:t.p*1490}}
 let cells=seq(18).map(j=>{
 let x=Math.floor(j/3),y=j%3
 return {x,y,...event(F.states[x].num*H.states[y].num)}
 })
 let rows=seq(6).map(i=>sum(cells.filter(z=>z.x===i).map(z=>z.num))),columns=seq(3).map(i=>sum(cells.filter(z=>z.y===i).map(z=>z.num)))
 check(sum(rows)===den&&sum(columns)===den,'total')
 rows.forEach((n,i)=>close(n/den,F.states[i].p));columns.forEach((n,i)=>close(n/den,H.states[i].p))
 close(sum(cells.map(z=>z.x*z.y*z.p)),F.mean.p*H.mean.p)
 let periods=[50,100,300,500,1000,1486,3000,5000,10000]
 let J=obj(ids,(j,i)=>{
 let x=[3,3,4,4,5,5,4,0][i],y=[1,2,1,2,1,2,0,2][i],members=seq(18).filter(k=>k>=3*x&&k%3>=y)
 let e=event(F.states[x].tail.num*H.states[y].tail.num),p=e.p
 check(e.num===sum(members.map(k=>cells[k].num)),'threshold')
 return {x,y,members,...e,mean:p,variance:p-p*p,none:obj(periods,n=>Math.pow(1-p,n)),within:obj(periods,n=>1-Math.pow(1-p,n)),counts:obj(periods,n=>[p*n,(p-p*p)*n])}
 })
 for(let [i,j] of [[2,1],[3,1],[4,3],[4,2],[5,3],[6,5],[6,4],[3,7],[2,8]])check(J['J'+i].members.every(x=>J['J'+j].members.includes(x)),'nested')
 // Enumerate subsets of abstract slots and compare common masks.
 let masks=(n,k)=>seq(1<<n).filter(x=>x.toString(2).split('1').length===k+1)
 let f=masks(9,5),b=masks(4,2),cover=f.length*b.length,overlap=[]
 for(let a=0;a<=9;a++)for(let t=0;t<=4;t++){
 let union=new Set()
 for(let x of f)for(let y of b){union.add((x<<8)+y);union.add((x<<(17-a))+(y<<(4-t)))}
 let both=2*cover-union.size
 check(both===C(a,5)*C(t,2),'intersection')
 overlap.push({a,b:t,both,union:union.size})
 }
 return [F,H,{den,cells,rows,columns,covariance:0},J,{frontDraw:C(35,5),frontPool:C(35,9),frontCover:f.length,backDraw:C(12,2),backPool:C(12,4),backCover:b.length,draws:den,pools:C(35,9)*C(12,4),cover,overlap}]
}
function reconstruct(){
 let {data,audit}=input(),math=theory(),[F,H,Q,J]=math
 let pools=Object.groupBy(data.R15_pool_distributions,t=>t.issue),vectors=Object.groupBy(data.R16_vectors,t=>t.issue)
 check(data.R15_pool_distributions.length===33181&&data.R16_vectors.length===3946,'input counts')
 let {pairs,pools:back}=data.R18_二码四码覆盖矩阵,R=data.R18_随机数学基准
 check(R.den===66&&R.numerators.join()==='28,32,6'&&R.pools.join()==='210,240,45'&&R.mean===2/3&&R.full===1/11&&R.ge1===38/66,'R18')
 for(let [v,n,k] of [[pairs,66,2],[back,495,4]]){
 check(v.length===n&&new Set(v.map(String)).size===n&&v.every(p=>p.length===k&&p.every((x,i)=>x>=1&&x<=12&&(!i||x>p[i-1]))),'back support')
 }
 for(let p of pairs){
 let hist=[0,0,0];for(let a of back)hist[p.filter(x=>a.includes(x)).length]++
 check(hist.join()==='210,240,45','back enumeration')
 }
 let h=R.pools.map(x=>x/495),labels=['均匀随机九码','原最高K前沿等权','完整等价类内对称化','前区历史实绩','M0所在向量类内对称化'].map(t=>t+'＋后区条件随机期望')
 let rows=data.R16_perwindow.map((w,i)=>{
 let z=data.R15_perwindow[i],issue=+w.issue,frontValid=![21046,22043,25002,26147].includes(issue)
 let row={issue,segment:i<741?'early':'late',frontValid,backValid:true,common:frontValid,H0:h,joint:null}
 if(!frontValid){check(!pools[issue]&&!vectors[issue],'empty inputs');return row}
 let a=pools[issue],v=vectors[issue],N=a.length
 check(z.M===N&&w.M===N&&sum(v.map(t=>t.m))===N&&a.filter(t=>t.m0).length===1,'M')
 let hits=a.map(t=>t.pool.filter(x=>w.actual.includes(x)).length),m=hits[a.findIndex(t=>t.m0)]
 check(m===z.m0Hit&&a.every((t,j)=>hits[j]===t.hit),'M0')
 let dist=v.map(t=>{
 let p=[1]
 t.r.forEach((r,k)=>{
 let n=z.n[k],h=z.h[k],b=Array(p.length+h).fill(0)
 p.forEach((u,l)=>{for(let j=0;j<=h;j++)b[l+j]+=u*C(r,j)*C(n-r,h-j)/C(n,h)})
 p=b
 })
 let d=seq(6).map(x=>p[x]||0);d.forEach((x,j)=>close(x,t.counts[j]/t.O));return d
 })
 let frontiers=[F.states.map(s=>s.reverse.p),seq(6).map(x=>hits.filter(y=>x===y).length/N),seq(6).map(x=>sum(v.map((t,j)=>t.m*dist[j][x]))/N),seq(6).map(x=>+(x===m)),dist[v.findIndex(t=>t.VD===1)]]
 row.joint=obj(names,(k,l)=>{
 let front=frontiers[l],key=['B0','B1','VM','M0','VD'][l],r=k.replace('-','')
 close(sum(front),1)
 front.forEach((x,j)=>{close(x,w.pmf[key][j]);close(x,z.pmf[r][j])})
 for(let [metric,p] of Object.entries({mean:sum(front.map((x,i)=>x*i)),ge3:sum(front.slice(3)),ge4:front[4]+front[5],eq5:front[5]})){
 close(p,w.scores[key][metric]);close(p,z.scores[r][metric])
 }
 let grid=seq(18).map(j=>front[Math.floor(j/3)]*h[j%3])
 let q=obj(ids,j=>sum(front.slice(J[j].x))*sum(h.slice(J[j].y)))
 return {label:labels[l],front,grid,J:q,delta:obj(ids,j=>q[j]-J[j].p)}
 })
 return row
 })
 let summary={},dec={}
 for(let g of segments){
 let v=rows.filter(t=>g==='all'||t.segment===g),valid=v.filter(t=>t.frontValid),n=valid.length
 let objects=obj(names,(k,l)=>{
 let front=seq(6).map(x=>sum(valid.map(w=>w.joint[k].front[x]))),grid=front.flatMap(u=>h.map(y=>y*u))
 let j=obj(ids,t=>sum(J[t].members.map(x=>grid[x])))
 return {label:labels[l],front,grid,gridMean:grid.map(x=>x/n),gridDelta:grid.map((x,i)=>x-n*Q.cells[i].p),J:j,delta:obj(ids,t=>j[t]-n*J[t].p)}
 })
 summary[g]={raw:v.length,back:v.length,front:n,common:n,empty:v.filter(x=>!x.common).map(x=>x.issue),backH0:h.map(y=>y*v.length),objects}
 dec[g]=obj(names,k=>obj(ids,t=>{
 let {x,y}=J[t],frontBase=F.states[x].tail.p*n,frontTotal=sum(objects[k].front.slice(x)),frontDelta=frontTotal-frontBase,backP=H.states[y].tail.p
 let jointDelta=objects[k].delta[t],scaled=frontDelta*backP
 check(Math.abs(scaled-jointDelta)<1e-8,'scale math')
 return {frontTotal,frontBase,frontDelta,backP,scaled,jointDelta}
 }))
 }
 return {math,rows,summary,dec,audit}
}
module.exports=reconstruct
if(require.main===module)console.log('PASS',reconstruct().rows.length)

