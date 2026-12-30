const {input,ck,seq,sum,obj,U,Z}=require('./io')
function select(n,start=1){
 if(!n)return [[]]
 let r=[]
 for(let i=start;i<=13-n;i++)for(let tail of select(n-1,i+1))r.push([i,...tail])
 return r
}
function tiers(v){
 let left=U.slice(),a=Z(12)
 for(let [k,n] of [[0,2],[4,-2],[2,2],[1,3],[3,3]]){
 let value=x=>k===2?Math.abs(v[x-1]-5.5):-v[x-1]
 let r=left.slice().sort((i,j)=>value(i)-value(j))
 for(let x of n>0?r.slice(0,n):r.slice(n)){a[x-1]=k;left.splice(left.indexOf(x),1)}
 }
 return a
}
let map=[]
;[[0,6,12,18,24],[2,10,14,22],[19,17,5,7],[1,23,11,13],[16,8,21,15]].forEach((g,i)=>g.forEach(j=>map[j]=i+1))
function recompute(){
 let src=input(),{W,M,stats,keys,warm}=src,pairs=select(2),pools=select(4)
 let edges=pools.map(q=>seq(66).filter(j=>pairs[j].every(x=>q.includes(x))))
 for(let [a,b] of [[pairs,M.pairs],[pools,M.pools],[edges,M.edges]])ck(JSON.stringify(a)===JSON.stringify(b),'index')
 for(let [j,p] of pairs.entries()){
 let h=Z(3)
 for(let q of pools)h[p.filter(x=>q.includes(x)).length]++
 ck(h.join()==='210,240,45'&&M.inv[j].join()===seq(495).filter(k=>edges[k].includes(j)).join(),'H0')
 }
 let fifo=warm.map((a,i)=>{
 let lost=U.filter(x=>a[65][6][x-1]-Number(pairs[65].includes(x))<W[i].f[x-1])
 ck(lost.length===2&&a.every((r,j)=>U.every(x=>r[6][x-1]===W[i].f[x-1]-Number(lost.includes(x))+Number(pairs[j].includes(x)))),'warm')
 return lost
 })
 let rows=[],front=[],n=0,actual=[0,0,0],checks=[],roundedChanges=[],tieR=[]
 let codeTotals={13:16298,14:15129,15:11191,45:2277}
 let mask=p=>p.reduce((m,x)=>m|(1<<x),0),pm=pairs.map(mask),qm=pools.map(mask)
 let windows=W[0].window.slice()
 for(let [i,w] of W.entries()){
 let f=U.map(x=>fifo.filter(p=>p.includes(x)).length),old=tiers(f)
 ck(fifo.length===33&&sum(f)===66&&old.join('')===w.t&&f.join()===w.f.join()&&windows.join()===w.window.join(),'window')
 let first=windows.shift();fifo.shift()
 let base=U.map(x=>fifo.filter(p=>p.includes(x)).length)
 let labels=pairs.map(pair=>{
 let next=tiers(base.map((v,j)=>v+Number(pair.includes(j+1))))
 let [a,b]=pair.map(x=>map[old[x-1]*5+next[x-1]])
 ck(a&&b,'unmapped');return 10*Math.min(a,b)+Math.max(a,b)
 })
 let N={},R={},target=null,max=-1n
 for(let k of [13,14,15,45]){
 N[k]=labels.reduce((s,x)=>s+(x===k),0)
 R[k]=N[k]/(codeTotals[k]/1442)
 if(N[k]&&(target===null||BigInt(N[k])*BigInt(codeTotals[target])>BigInt(N[target])*BigInt(codeTotals[k])))target=k
 }
 if(target&&keys.filter(k=>N[k]*codeTotals[target]===N[target]*codeTotals[k]).length>1)tieR.push(w.issue)
 let rounded=[13,14,15,45].filter(k=>N[k]).sort((a,b)=>N[b]/Number(stats[b].decimal)-N[a]/Number(stats[a].decimal))[0]??null
 if(rounded!==target)roundedChanges.push(w.issue)
 let d=null,C=null,T=null,cTop=[],tTop=[],maxC=null,maxT=null,winner=null,four=null,inside=null,result=null
 if(target){
 C=Z(495);d=Z(12)
 let wanted=[]
 for(let j=0;j<66;j++)if(labels[j]===target){
 wanted.push(j);for(let x of pairs[j])d[x-1]++
 for(let k of M.inv[j])C[k]++
 }
 T=pools.map(q=>q.reduce((s,x)=>s+d[x-1],0))
 let order=seq(495).sort((a,b)=>C[b]-C[a]||T[b]-T[a]||a-b)
 winner=order[0];maxC=C[winner];maxT=T[winner]
 cTop=seq(495).filter(j=>C[j]===maxC);tTop=cTop.filter(j=>T[j]===maxT)
 four=pools[winner];inside=edges[winner].map(j=>pairs[j].concat(labels[j]))
 ck(sum(C)===45*N[target]&&sum(T)===330*N[target]&&inside.filter(r=>r[2]===target).length===maxC,'incidence')
 if(i%70===0){
 for(let j=0;j<495;j++){
 let set=new Set(pools[j])
 let hits=wanted.filter(x=>(pm[x]&qm[j])===pm[x]).length,sets=wanted.filter(x=>pairs[x].every(y=>set.has(y))).length
 ck(C[j]===hits&&hits===sets&&edges[j].length===6,'mask and set')
 }
 checks.push(w.issue)
 }
 }
 front.push({issue:w.issue,labels,d,C,T,cTop,tTop})
 if(four){
 let Y=w.draw.filter(x=>four.includes(x)).length,full=Y===2
 n++;actual=[actual[0]+full,actual[1]+(Y>0),actual[2]+Y]
 result={Y,full,targetHit:labels[w.id]===target,Dfull:(+full*11-1)/11,Dge1:(+(Y>0)*66-38)/66,Dmean:(Y*3-2)/3}
 }
 let expected=[n*45/495,n*285/495,n*330/495]
 rows.push({issue:w.issue,segment:w.issue<22001?'early':'late',window:[first,...windows],removed:first,N,R,target,noCandidate:target===null,reason:target?null:'四结构候选数均为0',maxC,maxT,cTies:cTop.length,finalTies:tTop.length,winner,four,inside,draw:w.draw,result,cumulative:{issued:n,actual,expected,delta:expected.map((e,j)=>actual[j]-e)}})
 fifo.push(w.draw);windows.push(w.issue)
 }
 ck(checks.length>=20,'checkpoint total')
 return {src,rows,front,checks,roundedChanges,tieR}
}
module.exports=recompute
if(require.main===module)console.log('PASS checkpoints',recompute().checks)
