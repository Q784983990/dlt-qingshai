const {seq,metrics,avg,sum,obj,select,stages}=require('./base')
const seed=20261229
function estimate(raw){
 const n=raw.length,N=10000,cols=metrics.length,K=Math.ceil(n/33)
 let state=seed
 const starts=Uint16Array.from({length:N*K},()=>{
 state=(state+1831565813)>>>0
 let x=Math.imul(state|1,state^(state>>>15))
 x^=x+Math.imul(x^(x>>>7),x|61)
 return Math.trunc(((x^(x>>>14))>>>0)/4294967296*(n-32))
 })
 let valid=raw.filter(w=>!w.empty)
 return obj(metrics,key=>{
 let col=raw.map(w=>w.empty?null:w[key]??null),sample=col.filter(x=>x!==null)
 function partial(len){
 let t=new Float64Array(n-32),m=new Uint8Array(n-32)
 for(let start=0;start<=n-33;start++)for(let i=start;i<start+len;i++)if(col[i]!=null){t[start]+=col[i];m[start]++}
 return [t,m]
 }
 let [a,b]=partial(33),[c,d]=partial(n-33*(K-1)),s=[],h=[],e=[]
 for(let j=0;j<N*K;){
 let total=0,count=0
 for(let u=1;u<K;u++){let r=starts[j++];total+=a[r];count+=b[r]}
 let last=starts[j++];total+=c[last];count+=d[last]
 if(count){s.push(total);h.push(total/count);e.push(count)}
 }
 let size=e.length
 function compute(arr,point,test){
 let sorted=Float64Array.from(arr).sort(),r={point,bootstrapMean:avg(sorted),ci95:[sorted[Math.trunc(size/40)],sorted[Math.trunc(size*39/40)]]}
 if(test)r.p=(1+arr.filter(t=>Math.abs(t-point)>=Math.abs(point)-1e-9).length)/(size+1)
 return r
 }
 return {originalN:n,validN:valid.length,comparableN:sample.length,effectiveB:size,failed:N-size,effRange:[Math.min(...e),Math.max(...e)],effMean:avg(e),sum:compute(s,sum(sample),false),mean:compute(h,avg(sample),key!='S')}
 })
}
module.exports=W=>({settings:{blockLen:33,circular:false,B:10000,seed,rng:'mulberry32'},...obj(stages,g=>estimate(select(W,g)))})
