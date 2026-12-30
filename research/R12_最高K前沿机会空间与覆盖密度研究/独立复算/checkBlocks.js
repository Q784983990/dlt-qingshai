const {assert,save}=require('./inputs')
const close=(x,y)=>assert(Number.isFinite(y)&&Math.abs(x-y)<1e-8)
module.exports=(rows,boot)=>{
let diffs={},nKeys=['R_total','R_opportunity','R_density','R_decision','R_frontier','residual'],keys=[4,5].flatMap(k=>nKeys.map(n=>n+k))
for(let g of ['all','early','late']){
 let w=rows.filter(x=>g=='all'||x.segment==g),n=w.length,seed=20261227
 let pref=[Array(13).fill(0)]
 for(let x of w)pref.push(pref.at(-1).map((v,i)=>v+(x.empty?0:i==12?1:x[keys[i]])))
 let data=[]
 for(let b=0;b<10000;b++){
 let t=Array(13).fill(0)
 for(let left=n;left>0;left-=33){
 seed=(seed+1831565813)>>>0
 let z=Math.imul(seed^(seed>>>15),1|seed)
 z=(z+Math.imul(z^(z>>>7),61|z))^z
 let start=Math.floor(((z^(z>>>14))>>>0)/2**32*(n-32)),end=start+Math.min(left,33)
 for(let j=0;j<13;j++)t[j]+=pref[end][j]-pref[start][j]
 }
 for(let i of [0,6]){close(t[i],t[i+1]+t[i+2]+t[i+3]);close(t[i+4],t[i+1]+t[i+2])}
 assert(t[12]>0);data.push(t)
 }
 let eff=data.map(t=>t[12]),mean=v=>v.reduce((s,x)=>s+x)/v.length
 for(let [i,key] of keys.entries())for(let m of ['mean','sum']){
 let x=boot[g][key][m],v=data.map(t=>t[i]/(m=='mean'?t[12]:1)).sort((a,b)=>a-b)
 for(let [k,y] of Object.entries({originalN:n,originalValidN:pref[n][12],originalComparableN:pref[n][12],effectiveB:data.length,failed:0,effMin:Math.min(...eff),effMax:Math.max(...eff),effMean:mean(eff),pointEstimate:pref[n][i]/(m=='mean'?pref[n][12]:1),bootstrapMean:mean(v)}))close(y,x[k])
 close(v[250],x.ci95[0]);close(v[9750],x.ci95[1])
 }
}
}
