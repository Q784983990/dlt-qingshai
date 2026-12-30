const {plan,seq,sum,avg,obj}=require('./input')
const fields='B between within fullMean fullWithin D L4 L4E L4N weightedE weightedN K1 K2 K3 delta asymRate classMean classVariance'.split(' ')
const ratio='K1Exposure K2Exposure K3Exposure L4Pair L4Group L4EPair L4EGroup L4NPair L4NGroup'.split(' ')
module.exports=(W,paired,alt)=>{
 let out={settings:{seed:plan.seed,RNG:plan.RNG,length:33,reps:10000,circular:false}},by=new Map(paired.map(x=>[x.issue,x]))
 for(let g of plan.segments){
 let w=W.filter(x=>g=='all'||x.segment==g),n=w.length,seed=plan.seed,len=Math.ceil(n/33)
 function next(){seed=(seed+1831565813)>>>0;let z=Math.imul(seed^(seed>>>15),seed|1);z=(z+Math.imul(z^(z>>>7),z|61))^z;return Math.floor(((z^(z>>>14))>>>0)/4294967296*(n-32))}
 let starts=Uint16Array.from({length:len*10000},next)
 out[g]=obj(fields.concat(ratio),key=>{
 let r=ratio.includes(key),d=w.map(t=>{
 if(t.empty)return [0,0]
 if(!r)return t[key]==null?[0,0]:[t[key],1]
 if(key[0]=='K'){let z=t.core[key.slice(0,2)];return [z.hits,z.n]}
 let z=by.get(t.issue),kind=['E','N'].includes(key[2])?key[2]:'all',a=z.summary[kind]
 return key.endsWith('Pair')?[sum(z.items.filter(x=>kind=='all'||kind==x.kind).map(x=>x.diff)),a.pairs]:[a.groupSum,a.groups]
 })
 let count=d.filter(x=>x[1]).length,denom=sum(d.map(x=>x[1])),total=sum(d.map(x=>x[0])),s=[],m=[],eff=[]
 let u=[0],v=[0];for(let [x,y] of d){u.push(u.at(-1)+x);v.push(v.at(-1)+y)}
 function cache(l){return seq(n-32).map(i=>{let a=0,b=0;for(let j=i;j<i+l;j++){a+=d[j][0];b+=d[j][1]}return [a,b]})}
 let full=alt?cache(33):null,last=alt?cache(n-(len-1)*33):null
 for(let j=0;j<starts.length;){
 let x=0,y=0
 for(let i=0;i<len;i++){
 let a=starts[j++],end=a+Math.min(33,n-i*33)
 if(alt){let h=(i==len-1?last:full)[a];x+=h[0];y+=h[1]}else{x+=u[end]-u[a];y+=v[end]-v[a]}
 }
 if(y){s.push(x);m.push(x/y);eff.push(y)}
 }
 let N=m.length
 function calc(a,point){
 if(!N)return {point:null,bootstrapMean:null,ci95:null}
 a.sort((a,b)=>a-b)
 return {point,bootstrapMean:avg(a),ci95:[a[Math.floor(N*.025)],a[Math.floor(N*.975)]]}
 }
 let z={originalN:n,validN:w.filter(x=>!x.empty).length,comparableN:count,denom,effectiveB:N,failed:10000-N,effRange:N?[Math.min(...eff),Math.max(...eff)]:null,effMean:avg(eff),mean:calc(m,total/denom)}
 if(!r)z.sum=calc(s,total)
 if(plan.block.includes(key)){
 let nullMean=key[0]=='K'?1/7:0,point=z.mean.point
 z.degenerate=!N||m.at(-1)-m[0]<1e-12
 z.p=z.degenerate?1:(1+m.filter(t=>Math.abs(t-point)>=Math.abs(point-nullMean)-1e-10).length)/(N+1)
 }
 return z
 })
 }
 return out
}
