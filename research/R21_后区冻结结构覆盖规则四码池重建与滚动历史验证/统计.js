const {put,seq,obj,sum,Z,ck}=require('./io')
module.exports=function(out,p){
const base={label:'H0：495池等权，每个出号窗口一个四码池',counts:[210,240,45],prob:[28/66,32/66,6/66],mean:2/3,variance:40/99,ge1:38/66,full:1/11}
let metric=p.test,ref=[base.full,base.ge1,base.mean]
function summarize(a){
 let v=a.filter(x=>x.result),n=v.length,hist=seq(3).map(i=>v.filter(x=>x.result.Y===i).length)
 let actual=[hist[2],hist[1]+hist[2],hist[1]+2*hist[2]],expected=ref.map(x=>x*n)
 function ties(k){let h={};for(let y of v)h[y[k]]=(h[y[k]]||0)+1
 return {mean:n?sum(v.map(y=>y[k]))/n:null,hist:h,multiple:v.filter(y=>y[k]>1).length}}
 return {raw:a.length,n,coverage:n/a.length,empty:a.filter(x=>!x.result).map(x=>x.issue),hist,expectedHist:base.prob.map(x=>x*n),actual,expected,delta:actual.map((x,j)=>x-expected[j]),rates:n?actual.map(x=>x/n):null,targetHits:v.filter(x=>x.result.targetHit).length,candidates:sum(v.map(x=>x.N[x.target])),covered:sum(v.map(x=>x.maxC)),cTies:ties('cTies'),finalTies:ties('finalTies')}
}
let v=out.filter(y=>y.result),all=summarize(out),early=summarize(out.slice(0,741)),late=summarize(out.slice(741))
let groups={all,early,late,issued:summarize(v),noCandidate:{n:all.empty.length,issues:all.empty,hits:null,budget:0,factor:1},byC:obj([...new Set(v.map(y=>y.maxC))].sort(),c=>summarize(v.filter(x=>x.maxC===c)))}
let family=metric.map((id,i)=>{
 let values=[[0,0,1],[0,1,1],[0,1,2]][i],logs=p.lambda.map(l=>l*all.actual[i]-v.length*Math.log(sum(base.prob.map((q,y)=>q*Math.exp(l*values[y])))))
 let m=Math.max(...logs),logE=m+Math.log(sum(logs.map(x=>Math.exp(x-m)))/6)
 let positives=v.map(x=>x.result[id]).filter(x=>x>0).sort((a,b)=>b-a)
 return {id,logs,logE,E:Math.exp(logE),p:Math.min(1,Math.exp(-logE)),effect:all.delta[i]/v.length,delta:all.delta[i],early:early.delta[i],late:late.delta[i],positiveCount:positives.length,trimDelta:all.delta[i]-sum(positives.slice(0,33))}
})
let last=0
family.slice().sort((a,b)=>a.p-b.p).forEach((x,i)=>{x.holm=last=Math.min(1,Math.max(last,(3-i)*x.p));x.pass=x.holm<=.05&&Math.min(x.delta,x.early,x.late,x.trimDelta)>0})
let seed=p.seed
function random(){let t=seed=(seed+0x6d2b79f5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
let samples=[[],[],[]],sizes=[]
for(let b=0;b<p.B;b++){
 let n=0,h=Z(3)
 for(let i=0;i<out.length;i+=33){
 let j=Math.floor(random()*(out.length-32))
 for(let k=0;k<Math.min(33,out.length-i);k++){
 let r=out[j+k].result;if(r){n++;h[r.Y]++}
 }
 }
 sizes.push(n)
 ;[h[2],n-h[0],h[1]+2*h[2]].forEach((x,i)=>samples[i].push(x/n-ref[i]))
}
let block={B:p.B,seed:p.seed,length:33,denRange:[Math.min(...sizes),Math.max(...sizes)],tailMC:Math.sqrt(.025*.975/p.B),summary:obj(metric,(id,i)=>{
 let a=samples[i].sort((x,y)=>x-y),mean=sum(a)/p.B,sd=Math.sqrt(sum(a.map(x=>(x-mean)**2))/(p.B-1))
 return {mean,sd,mcSE:sd/Math.sqrt(p.B),ci:[a[124],a[4874]]}
})}
put('分段汇总',groups);put('等预算统计',base);put('统计检验',{lambda:p.lambda,primary:'Dfull',family,pass:family[0].pass});put('区块重采样',block)
}
