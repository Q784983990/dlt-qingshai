const {sum,mean,dict,seq,random,pairs,layers,segs,choose}=require('./math')
let keys=['S','D','A','B',...pairs.map(k=>'pair'+k),...layers,'missGap','missDelta',...[4,5].flatMap(k=>['linear','rest','condLin','condRest','R_frontier','R_opportunity','R_density','condS'].map(x=>x+k))]
function run(w,alternate=false){
 let n=w.length,rng=random(20261229),valid=w.filter(x=>!x.empty),draws=[]
 if(alternate){
 let state=20261229
 for(let b=0;b<10000;b++)draws.push(Array.from({length:Math.ceil(n/33)},()=>{
 state=(state+1831565813)>>>0
 let z=Math.imul(state^(state>>>15),state|1)
 z=(z+Math.imul(z^(z>>>7),z|61))^z
 return Math.floor(((z^(z>>>14))>>>0)*(n-32)/4294967296)
 }))
 }else for(let b=0;b<10000;b++){let sample=[];for(let j=0;j<n;j+=33)sample.push(Math.floor(rng()*(n-32)));draws.push(sample)}
 return dict(keys,key=>{
 let y=w.map(x=>x.empty?null:x[key]??null),values=y.filter(x=>x!=null),a=[0],c=[0],sums=[],means=[],eff=[]
 y.forEach(x=>{a.push(a.at(-1)+(x??0));c.push(c.at(-1)+(x!=null))})
 let cache={}
 if(alternate)for(let len of new Set([33,n%33||33]))cache[len]=seq(n-32).map(i=>{let v=y.slice(i,i+len).filter(x=>x!=null);return [sum(v),v.length]})
 for(let sample of draws){
 let t=0,m=0,left=n
 for(let j of sample){let len=Math.min(33,left)
 if(alternate){let p=cache[len][j];t+=p[0];m+=p[1]}else{t+=a[j+len]-a[j];m+=c[j+len]-c[j]}
 left-=len}
 if(m){eff.push(m);sums.push(t);means.push(t/m)}
 }
 let B=means.length
 function result(v,point){
 if(!B)return {point:null,bootstrapMean:null,ci95:null,p:null}
 v.sort((x,y)=>x-y);let p=(1+v.filter(x=>Math.abs(x-point)>=Math.abs(point)-1e-9).length)/(B+1)
 return {point,bootstrapMean:mean(v),ci95:[v[Math.floor(.025*B)],v[Math.floor(.975*B)]],p}
 }
 return {originalN:n,validN:valid.length,comparableN:values.length,effectiveB:B,failed:10000-B,effRange:B?[Math.min(...eff),Math.max(...eff)]:null,effMean:mean(eff),sum:result(sums,sum(values)),mean:result(means,mean(values))}
 })
}
module.exports=(W,alt=false)=>({settings:{blockLen:33,circular:false,B:10000,seed:20261229,rng:'mulberry32'},...dict(segs,g=>run(choose(W,g),alt))})

