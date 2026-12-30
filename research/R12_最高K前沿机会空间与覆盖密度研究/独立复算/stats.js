const {save,assert}=require('./inputs')
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>a.length?sum(a)/a.length:null,stat=a=>({sum:sum(a),mean:mean(a)}),dict=(a,f)=>Object.fromEntries(a.map(x=>[x,f(x)]))
function rng(seed){return ()=>{let t=seed=(seed+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function pb(p,n){
 let v=[1];for(let x of p){v.push(0);for(let i=v.length-1;i>=0;i--)v[i]=v[i]*(1-x)+(v[i-1]||0)*x}
 let q=x=>{let s=0;return v.findIndex(y=>(s+=y)>=x)}
 return {expected:sum(p),variance:sum(p.map(x=>x*(1-x))),observed:n,ci95:[q(.025),q(.975)],upper:sum(v.slice(n)),lower:sum(v.slice(0,n+1)),pmf:v}
}
const fields=['R_total','R_opportunity','R_density','R_decision','R_frontier','residual']
function agg(w,k){
 let v=w.filter(x=>x['I'+k]),a=(key,b=w)=>b.map(x=>x[key+k]),I=v.length,Q=sum(a('q')),Y=sum(a('Y'))
 return {valid:w.length,I,Q,ratio:Q?I/Q:null,gap:I-Q,miss:I-Y,Y,metrics:dict(['L','q','d','s','I','Y',...fields],n=>stat(a(n))),conditional:dict(['J','d','s'],n=>stat(a(n,v))),classes:dict([0,1,2,3].map(j=>'G'+k+j),g=>a('G').filter(x=>x==g).length)}
}
function density(w,k,H,seed){
 let B=200000,rand=rng(seed),sim=new Float64Array(B),cases=w.filter(x=>x['I'+k]).map(x=>{
 let h=H.get(x.issue)['H'+k],M=x.frontierSize,L=x['L'+k],d=x['d'+k],s=x['s'+k],cdf=[],p=0
 let variance=0,expected=0
 for(let j=1;j<=M;j++){p+=h[j];cdf.push(p);expected+=h[j]/L*j/M;variance+=h[j]/L*(j/M-d)**2}
 assert(Math.abs(expected-d)<1e-12)
 for(let i=0;i<B;i++){let u=rand()*L,j=0;while(cdf[j]<=u)j++;sim[i]+=(j+1)/M}
 return {issue:x.issue,expected,variance,s,deviation:s-d}
 })
 let n=cases.length,expected=sum(cases.map(x=>x.expected)),observed=sum(cases.map(x=>x.s)),variance=sum(cases.map(x=>x.variance)),lo=0,hi=0
 sim.sort();for(let x of sim){lo+=x<=observed+1e-12;hi+=x>=observed-1e-12}
 let tail=t=>({p:t/B,mcSE:Math.sqrt(t/B*(1-t/B)/B)})
 return {cases,n,expected,variance,observed,deviation:observed-expected,meanExpected:n?expected/n:null,meanObserved:n?observed/n:null,meanVariance:n?variance/n**2:null,B,seed,RNG:'mulberry32',sumCI95:[sim[5000],sim[195000]],lower:tail(lo),upper:tail(hi),meanSumSE:Math.sqrt(variance/B)}
}
function blocks(rows){
 let n=rows.length,keys=[4,5].flatMap(k=>fields.map(f=>f+k)),a=rows.map(x=>x.empty?null:keys.map(k=>x[k])),valid=a.filter(Boolean),rand=rng(20261227),eff=[],out=keys.map(()=>[])
 for(let b=0;b<10000;b++){
 let t=Array(keys.length).fill(0),m=0
 for(let i=0;i<n;i+=33){let start=Math.floor(rand()*(n-32));for(let j=0;j<33&&i+j<n;j++){let v=a[start+j];if(v){m++;for(let l=0;l<t.length;l++)t[l]+=v[l]}}}
 if(!m)continue
 for(let i of [0,6])assert(Math.abs(t[i]-t[i+3]-t[i+4])<1e-8&&Math.abs(t[i+4]-t[i+1]-t[i+2])<1e-8)
 eff.push(m);t.forEach((x,i)=>out[i].push(x))
 }
 let B=eff.length,meta={effectiveB:B,failed:10000-B,effMin:B?Math.min(...eff):null,effMax:B?Math.max(...eff):null,effMean:mean(eff),originalN:n,originalValidN:valid.length,originalComparableN:valid.length}
 return dict(keys,key=>{let i=keys.indexOf(key),obs=valid.map(x=>x[i]);return dict(['sum','mean'],mode=>{
 let v=out[i].map((x,j)=>mode=='sum'?x:x/eff[j]).sort((a,b)=>a-b)
 return {...meta,pointEstimate:obs.length?stat(obs)[mode]:null,bootstrapMean:mean(v),ci95:B?[v[Math.floor(.025*B)],v[Math.floor(.975*B)]]:null}
 })})
}
module.exports=(rows,hist)=>{
 let H=new Map(hist.map(x=>[x.issue,x])),valid=rows.filter(x=>!x.empty),segs=['all','early','late'],names=['segment_summary','opportunity_summary','contribution_decomposition','opportunity_reference','density_reference','decision_reference','block_bootstrap'],outputs=names.map(()=>({})),[seg,opp,dec,pbq,den,pbs,boot]=outputs
 for(let g of segs){
 let raw=rows.filter(x=>g=='all'||g==x.segment),w=raw.filter(x=>!x.empty),emptyIssues=raw.filter(x=>x.empty).map(x=>x.issue)
 seg[g]={originalN:raw.length,validN:w.length,emptyN:emptyIssues.length,emptyIssues,pools:sum(w.map(x=>x.frontierSize)),hitDistribution:dict([0,1,2,3,4,5],j=>w.filter(x=>x.m0Hit==j).length),hits:sum(w.map(x=>x.m0Hit))}
 for(let o of outputs.slice(1))o[g]={}
 for(let k of [4,5]){
 let u=seg[g][k]=opp[g][k]=agg(w,k)
 dec[g][k]=dict(fields,f=>{let v=w.map(x=>x[f+k]),p=v.filter(x=>x>0),m=v.filter(x=>x<0);return {...stat(v),positive:p.length,negative:m.length,zero:v.length-p.length-m.length,positiveSum:sum(p),negativeSum:sum(m)}})
 pbq[g][k]=pb(w.map(x=>x['q'+k]),u.I);pbs[g][k]=pb(w.map(x=>x['s'+k]),u.Y)
 den[g][k]=density(w,k,H,20261227+10*segs.indexOf(g)+k)
 }
 boot[g]=blocks(raw)
 }
 boot.settings={blockLen:33,B:10000,seed:20261227,RNG:'mulberry32',circular:false}
 names.forEach((n,i)=>save(n,outputs[i]))
 let strata=dict(['segment','structure','searchType','size'],key=>dict([...new Set(valid.map(x=>x[key]))],val=>dict([4,5],k=>agg(valid.filter(x=>x[key]==val),k))))
 save('strata_summary',strata)
 let ds=dict(['all','G41','G42','G43'],g=>{
 let w=valid.filter(x=>x.I4&&(g=='all'||x.G4==g))
 function report(v){let success=sum(v.map(x=>x.Y4)),sumS=sum(v.map(x=>x.s4));return {windows:v.length,success,failed:v.length-success,sumS,expected:sumS,difference:success-sumS}}
 let group=(bounds,f)=>dict(bounds,t=>report(w.filter(x=>bounds.find(b=>f(x)<=b)==t)))
 return {total:report(w),J_upper:group([1,3,5,10,Infinity],x=>x.J4),s_upper:group([.05,.1,.25,.5,1],x=>x.s4),allPools:report(w.filter(x=>x.s4==1))}
 })
 save('density_summary',{groups:ds,conditional:dict(segs,g=>dict([4,5],k=>opp[g][k].conditional))})
}
