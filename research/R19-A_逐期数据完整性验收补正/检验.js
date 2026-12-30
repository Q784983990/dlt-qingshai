const {get,idx,sum,zero}=require('./io')
const p=get('研究计划'),L=p.lambda.flatMap(x=>[x,-x])
function block(y,alt){
 let seed=p.seed,n=y.length,B=p.B
 function rnd(){let t=seed=(seed+0x6d2b79f5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
 let c=[0];for(let x of y)c.push(c.at(-1)+x)
 let a=idx(B).map(()=>{let s=0;for(let i=0;i<n;i+=33){let j=alt?33*Math.floor(rnd()*n/33):Math.floor(rnd()*(n-32));s+=c[j+Math.min(n-i,33)]-c[j]}return s/n}).sort((a,b)=>a-b)
 let m=sum(a)/B
 return {ci:[a[124],a[4874]],mean:m,mcSE:Math.sqrt(sum(a.map(x=>(x-m)**2))/B/(B-1)),cross:a[124]<=0&&a[4874]>=0}
}
function tests(){
 let T={}
 function add(id,i,x,m,v,values){
 let t=T[id]??={id,y:[],early:0,late:0,log:zero(L.length),actual:0,expected:0},d=x-m
 t.actual+=x;t.expected+=m;t.y.push(d);t[i<741?'early':'late']+=d
 if(v>0)for(let k=0;k<L.length;k++){
 let l=L[k],z=0
 if(!values)z=Math.log1p(m*Math.expm1(l))
 else{let b=-Infinity;for(let a of values)b=Math.max(b,l*a);let s=0;for(let a of values)s+=Math.exp(l*a-b);z=b+Math.log(s/66)}
 t.log[k]+=l*x-z
 }
 return [x,m,d,v>0?d/Math.sqrt(v):null,t.early+t.late]
 }
 function finish(){
 let stats=[],blocks={}
 for(let t of Object.values(T)){
 let {id,y,early,late,actual,expected}=t,n=y.length,delta=sum(y),b=Math.max(...t.log),logE=b+Math.log(sum(t.log.map(x=>Math.exp(x-b)))/L.length)
 let z=blocks[id]=block(y,id.startsWith('alt.'))
 stats.push({id,n,actual,expected,delta,early,late,effect:delta/n,logE,p:Math.min(1,Math.exp(-logE)),ci:z.ci,cross:z.cross})
 }
 stats.sort((a,b)=>a.p-b.p||a.id.localeCompare(b.id))
 let h=0;stats.forEach((x,i)=>{x.holm=h=Math.min(1,Math.max(h,x.p*(stats.length-i)));x.reject=h<=.05;x.repeat=x.reject&&x.early>0&&x.late>0&&x.ci[0]>0})
 return {stats,blocks:{B:p.B,seed:p.seed,length:33,tailMC:Math.sqrt(.025*.975/p.B),blocks}}
 }
 return {add,finish}
}
module.exports={tests,block}
