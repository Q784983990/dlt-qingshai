const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),eq=assert.deepEqual,root=__dirname
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f))),save=(n,x)=>fs.writeFileSync(path.join(root,'R17_'+n+'.json'),JSON.stringify(x,null,2)+'\n')
const plan=read('plan.json'),lock=sha(path.join(root,'plan.json'))
eq(lock,'35e250bac7905a762b0a3c18afd08d5d06b4d43e2a41c9319746d4929194449e')
const seq=n=>Array.from({length:n},(_,i)=>i),sum=a=>a.reduce((s,x)=>s+x,0),avg=a=>sum(a)/a.length,near=(x,y,t=1e-10)=>assert(Math.abs(x-y)<t,[x,y].join('/')),names=Object.keys(plan.alpha),obj=(a,f)=>Object.fromEntries(a.map(k=>[k,f(k)]))
function rng(seed){return ()=>{let x=seed=(seed+0x6d2b79f5)|0;x=Math.imul(x^x>>>15,x|1);x^=x+Math.imul(x^x>>>7,x|61);return ((x^x>>>14)>>>0)/4294967296}}
const C=seq(36).map(()=>Array(36).fill(0))
for(let i=0;i<=35;i++){C[i][0]=1;for(let j=1;j<=i;j++)C[i][j]=C[i-1][j-1]+C[i-1][j]}
function ge4(n,r,h,alt){
 let z=[1],den=1
 for(let i=0;i<n.length;i++){
 let N=n[i],H=h[i],R=r[i],a=alt?H:R,b=alt?R:H
 let y=Array(z.length+H).fill(0);den*=C[N][a]
 for(let x=0;x<=Math.min(a,b);x++)for(let j=0;j<z.length;j++)y[j+x]+=z[j]*C[b][x]*C[N-b][a-x]
 z=y
 }
 eq(sum(z),den);return sum(z.slice(4))/den
}
function input(alt=false){
 let p=process.env.R16_INPUT||path.join(root,'..','R16_最高K九码池活跃号码集合等价类占用向量与搜索重数贡献分解研究'),file=f=>path.join(p,f)
 let manifest=sha(file('SHA256SUMS.txt'));eq(manifest,'de70adba4c13084a554c3ee8fcca4c1b0652d9adb15c8d17532a298726efef2d')
 let hashes={}
 for(let line of fs.readFileSync(file('SHA256SUMS.txt'),'utf8').trim().split(/\r?\n/)){let [h,n]=line.split('  ',2);eq(sha(file(n)),h.toLowerCase());hashes[n]=h}
 let lines=n=>fs.readFileSync(file('R16_'+n+'.jsonl'),'utf8').trim().split(/\r?\n/).map(JSON.parse)
 let W=lines('perwindow'),vec=Object.groupBy(lines('vectors'),x=>x.issue),S=lines('conditional_support'),A=lines('activeRows')
 eq(W.length,1490);eq(W.filter(w=>w.empty).map(w=>w.issue),['21046','22043','25002','26147']);eq([W[0].issue,W.at(-1).issue],['17001','26147'])
 let j=0,rows=W.map((w,i)=>{
 let {issue,segment}=w;eq(segment,i<741?'early':'late');if(i)assert(issue>W[i-1].issue)
 if(w.empty)return {issue,segment,empty:true}
 let s=S[j],a=A[j++],v=vec[issue];eq([s.issue,a.issue],[issue,issue]);eq(s.n,a.n);eq(sum(a.n),w.a)
 let support=[],den=C[w.a][w.H];eq(den,s.fixedDenom)
 let a9=ge4([w.a],[9],[w.H],alt);near(a9,w.scores.A9.ge4)
 let seen=new Set()
 for(let [h,weight] of s.conditionalSupport){
 eq(sum(h),w.H);eq(h.reduce((p,y,k)=>p*C[a.n[k]][y],1),weight);assert(!seen.has(h.join()));seen.add(h.join())
 let p=v.map(x=>ge4(a.n,x.r,h,alt)),vo=sum(p.map((t,k)=>t*v[k].O))/w.totalO,vm=sum(p.map((t,k)=>t*v[k].m))/w.M
 let restriction=vo-a9,multiplicity=vm-vo
 if(v.length===1)multiplicity=0
 if(w.H<4)eq(vo+vm+a9,0)
 support.push({h,weight,restriction,multiplicity})
 }
 eq(sum(support.map(t=>t.weight)),den)
 let observed=support.find(t=>String(t.h)==String(a.h))
 let moments=obj(names,k=>{
 let m=sum(support.map(x=>x.weight*x[k]))/den,variance=sum(support.map(x=>x.weight*x[k]**2))/den
 near(m,0);near(variance,s.moments['fixedH.ge4.'+k].variance);near(observed[k],w.delta.ge4[k])
 return {observed:w.delta.ge4[k],variance,min:Math.min(...support.map(x=>x[k])),max:Math.max(...support.map(x=>x[k]))}
 })
 return {issue,segment,H:w.H,L:w.L,den,moments,support}
 })
 eq(j,1486)
 return {audit:{manifest,hashes,planSHA256:lock,raw:rows.length,valid:j,range:plan.history,empty:plan.excluded},rows}
}
function templates(rows,key,g='all'){
 let v=rows.filter(w=>g=='all'||w.segment==g),raw=v.map(x=>{
 if(x.empty)return null
 let m=x.moments[key],parts=new Map()
 for(let t of x.support)parts.set(t[key],(parts.get(t[key])||0)+t.weight)
 let values=[...parts.keys()].sort((a,b)=>a-b),probs=values.map(z=>parts.get(z)/x.den)
 return {...m,issue:x.issue,values,probs,info:m.variance>1e-20,H:x.H}
 }),valid=raw.filter(Boolean),info=valid.filter(t=>t.info)
 return {key,g,raw,valid,info,summary:{original:raw.length,n:valid.length,info:info.length,H45:valid.filter(t=>t.H>=4).length,observed:avg(valid.map(t=>t.observed)),variance:avg(valid.map(t=>t.variance)),ceiling:sum(info.map(t=>t.max))/valid.length}}
}
function tilt(t,b){
 let v=t.values,p=t.probs,m=t.max*b,s=0,first=0,second=0,w=[]
 for(let j=0;j<v.length;j++){let z=p[j]*Math.exp(b*v[j]-m);s+=z;first+=z*v[j];second+=z*v[j]**2;w.push(z)}
 let mean=first/s,psi=m+Math.log(s)
 return {mean,psi,variance:Math.max(0,second/s-mean*mean),kl:b*mean-psi,prob:w.map(z=>z/s)}
}
function calibrate(T,target){
 let n=T.valid.length,calc=b=>sum(T.info.map(t=>tilt(t,b).mean))/n
 let lo=0,hi=1
 if(target>0){assert(target<T.summary.ceiling);while(calc(hi)<target){hi*=2;assert(hi<1e10)}for(let i=0;i<55;i++){let b=(lo+hi)/2;if(calc(b)<target)lo=b;else hi=b}}
 let theta=target?(lo+hi)/2:0,law=T.info.map(t=>tilt(t,theta)),achieved=sum(law.map(x=>x.mean))/n
 near(achieved,target)
 return {theta,target,achieved,kl:target?sum(law.map(x=>x.kl))/n:0,conditionalVar:sum(law.map(x=>x.variance))/n}
}
module.exports={fs,path,root,read,save,sha,assert,eq,seq,sum,avg,near,plan,names,obj,rng,input,templates,tilt,calibrate}
