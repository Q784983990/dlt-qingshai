const {fs,file,put,ck,seq,U,obj,sum,Z,input}=require('./io')
const source=input(),{plan,files,rule,M,W,warm,stats,keys,train,validation}=source
function bands(f){
 let r=U.slice().sort((a,b)=>f[b-1]-f[a-1]||a-b),dist=x=>Math.abs(f[x-1]*12-66)
 let m=r.slice(2,10).sort((a,b)=>dist(a)-dist(b)||a-b).slice(0,2),v=r.slice(2,10).filter(x=>!m.includes(x))
 return U.map(x=>[r.slice(0,2),v.slice(0,3),m,v.slice(3),r.slice(-2)].findIndex(a=>a.includes(x))).join('')
}
let pre=warm.map((a,i)=>U.filter(x=>W[i].f[x-1]+Number(M.pairs[0].includes(x))-a[0][6][x-1]===1))
let history=pre.concat(W.map(x=>x.draw)),out=[],front=[],roundedChanges=[],tieR=[],running=Z(3),n=0
for(let [i,w] of W.entries()){
 let f=Z(12);for(let pair of history.slice(i,i+33))for(let x of pair)f[x-1]++
 let old=bands(f);ck(old===w.t&&w.f.join()===f.join(),'old')
 for(let x of history[i])f[x-1]--
 let labels=M.pairs.map(pair=>{
 let g=f.slice();for(let x of pair)g[x-1]++
 let t=bands(g),a=pair.map(x=>[1,3,2,4,5][rule.map[old[x-1]][t[x-1]]])
 ck(a.every(Boolean),'other');return +a.sort().join('')
 })
 let N=obj(keys,k=>labels.filter(x=>x===k).length),R=obj(keys,k=>N[k]*1442/stats[k].total)
 let valid=keys.filter(k=>N[k]),rank=valid.sort((a,b)=>N[b]*stats[a].total-N[a]*stats[b].total||a-b)
 let target=rank[0]??null
 if(rank.length>1&&R[target]===R[rank[1]])tieR.push(w.issue)
 if((rank.slice().sort((a,b)=>N[b]/stats[b].decimal-N[a]/stats[a].decimal||a-b)[0]??null)!==target)roundedChanges.push(w.issue)
 let d=Z(12)
 labels.forEach((x,j)=>{if(x===target)for(let v of M.pairs[j])d[v-1]++})
 let C=target?M.edges.map(e=>e.filter(j=>labels[j]===target).length):null,T=target?M.pools.map(p=>sum(p.map(x=>d[x-1]))):null
 let maxC=target?Math.max(...C):null,cTop=target?seq(495).filter(j=>C[j]===maxC):[],maxT=target?Math.max(...cTop.map(j=>T[j])):null,tTop=cTop.filter(j=>T[j]===maxT),winner=tTop[0]??null
 let four=target?M.pools[winner]:null,inside=target?M.edges[winner].map(j=>[...M.pairs[j],labels[j]]):null
 front.push({issue:w.issue,labels,d:target?d:null,C,T,cTop,tTop})
 let result=null
 if(target){
 let Y=four.filter(x=>w.draw.includes(x)).length,x=[+(Y===2),+(Y>=1),Y],D=x.map((v,k)=>v-[1/11,38/66,2/3][k])
 result={Y,full:Y===2,targetHit:labels[w.id]===target,Dfull:D[0],Dge1:D[1],Dmean:D[2]}
 n++;running=running.map((v,j)=>v+x[j])
 }
 let expected=[n/11,n*38/66,n*2/3]
 out.push({issue:w.issue,segment:i<741?'early':'late',window:w.window,removed:w.removed,N,R,target,noCandidate:!target,reason:target?null:'四结构候选数均为0',maxC,maxT,cTies:cTop.length,finalTies:tTop.length,winner,four,inside,draw:w.draw,result,cumulative:{issued:n,actual:running,expected,delta:running.map((v,k)=>v-expected[k])}})
}
let audit=validation.map((v,j)=>{
 let a=out.filter(w=>!j||w.segment===(j===1?'early':'late')),b=a.filter(x=>x.target)
 let byCode=obj(keys,k=>{let g=b.filter(x=>x.target===k);return [g.length,sum(g.map(x=>x.N[k])),g.filter(x=>x.result.targetHit).length]})
 let actual=[a.length,b.length,a.length-b.length,sum(b.map(x=>x.N[x.target])),b.filter(x=>x.result.targetHit).length]
 let ref=[v.windows,v.covered,v.empty,v.selected_candidate_total,v.hits]
 return {actual,ref,byCode,consistent:actual.join()===ref.join()&&keys.every(k=>{let x=v.selected_structure_counts[k];return byCode[k].join()===[x.windows,x.candidate_total,x.hits].join()})}
})
console.log(audit,roundedChanges,tieR.length)
ck(audit.every(x=>x.consistent),'legacy')
put('输入审计',{files,verifier:require('./io').sha('R21_独立验收程序.js'),range:plan.limits,targets:W.length,preheat:W[0].window,source:'R18旧频次＋首对指示−首对回代频次还原移出二码，预热仅33期'})
put('冻结规则核对',{train,stats,keys,ties:plan.ties,precision:plan.precision,roundedChanges,tieR,audit})
for(let [key,v] of [['逐期四码结果',out],['四码覆盖与并列前沿',front]])put(key,v.map(x=>JSON.stringify(x)).join('\n')+'\n')

require('./统计')(out,plan)
