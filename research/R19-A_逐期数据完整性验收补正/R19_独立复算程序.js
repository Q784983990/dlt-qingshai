const {input,fs,read,src,file,idx,M,S,P,sum,U,zero,assert,eq}=require('./io')
function check(b,k){if(!b)throw Error(k)}
function same(a,b,k){check(JSON.stringify(a)===JSON.stringify(b),k)}
function near(a,b,k){check(typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<1e-7,k)}
function tiers(f,k){
 let a=idx(12)
 if(k===1)a.reverse()
 if(k===2)a=idx(12).map(x=>((x+12-3)*5)%12)
 let t=zero(12)
 for(let [g,n] of [[0,2],[4,-2],[2,2],[1,3],[3,3]]){
 let key=x=>g===2?Math.abs(f[x]-5.5):-f[x],r=a.slice().sort((x,y)=>key(x)-key(y))
 for(let x of n<0?r.slice(n):r.slice(0,n)){t[x]=g;a.splice(a.indexOf(x),1)}
 }
 return t.join('')
}
let act=Array(25).fill(5)
;[[0,6,12,18,24],[19,17,5,7],[2,10,14,22],[1,23,11,13],[16,8,21,15]].forEach((v,i)=>v.forEach(p=>act[p]=i))
function independent(h){
 let rows=read(file('回代.jsonl')).split('\n'),ys=read(file('逐期样本外结果.jsonl')).split('\n')
 let r18=['逐期五档数据','全部二码回代数据','并列规则诊断'].map(n=>read(src+'R18_'+n+'.jsonl').split('\n'))
 let {pairs,pools,edges}=M
 for(let [a,n,k] of [[pairs,66,2],[pools,495,4]])check(a.length===n&&new Set(a.map(String)).size===n&&a.every(p=>p.length===k&&p.every((x,i)=>x>=1&&x<=12&&(!i||x>p[i-1]))),'matrix')
 let E=pools.map(p=>idx(66).filter(i=>pairs[i].every(x=>p.includes(x))))
 same(E,edges,'matrix')
 for(let pair of pairs)same([0,1,2].map(k=>pools.filter(p=>pair.filter(x=>p.includes(x)).length===k).length),[210,240,45],'hyper')
 check(ys.length===1490&&rows.length===1490,'length')
 let T={},cs=['a','big','perm'].map(()=>[zero(346)]),changed=[0,0],actual=[[0,0],[0,0]],agg=[{},{}]
 for(let i=0;i<1490;i++){
 let w=JSON.parse(rows[i]),y=JSON.parse(ys[i]),old=h.slice(i,i+33),[issue,,draw]=h[i+33],id=pairs.findIndex(p=>p[0]-1===draw[0]&&p[1]-1===draw[1])
 check(issue===w.issue&&issue===y.issue&&issue<=26147,'issue')
 check(!w.window.includes(issue),'leak');same(w.window,old.map(r=>r[0]),'window');check(w.removed===old[0][0],'remove')
 check(id>=0&&w.id===id,'draw')
 let [ref,b0,d0]=r18.map(f=>JSON.parse(f[i]))
 same([w.window,id,issue],[ref.window,ref.id,ref.issue],'R18')
 let flat=old.flatMap(r=>r[2]),freq=a=>U.map(x=>a.filter(y=>y===x).length)
 let branches=[w.a,w.big,w.perm],f=freq(flat)
 branches.forEach((b,k)=>{
 same(idx(5).map(g=>b.old.split(g).length-1),[2,3,2,3,2],'capacity')
 check(b.old===tiers(f,k),['tiers','tie','perm'][k]);if(k)changed[k-1]+=+(b.old!==w.a.old)
 check(b.labels.length===66,'missing');check(new Set(b.labels.map(r=>r[0])).size===66,'duplicate')
 let counts=[{},{}]
 pairs.forEach((pair,j)=>{
 let n=tiers(freq(flat.slice(2).concat(pair.map(x=>x-1))),k),p=pair.map(x=>5*b.old[x-1]+Number(n[x-1])),s=zero(6)
 for(let x of p)s[act[x]]++
 let l=S.indexOf(s.join('')),q=P.indexOf(Math.min(...p)*25+Math.max(...p)),r=b.labels[j]
 check(r[0]===j&&r[1]===l,'structure');check(r[2]===q,'path')
 if(k!==2){let a=k?d0.D[j]:b0[j];same([l,P[q]],[a[4],a[5]],'R18 labels')}
 ;[l,q].forEach((x,m)=>counts[m][x]=(counts[m][x]||0)+1)
 })
 same(counts,b.counts,'counts')
 let c=cs[k],next=c[i].slice()
 for(let q of [0,1]){
 let pos=q?21:0,x=b.labels[id][q+1]
 if(k)actual[k-1][q]+=+(x!==w.a.labels[id][q+1])
 for(let [j,n] of Object.entries(counts[q]))next[pos+Number(j)]-=n/66
 next[pos+x]++
 }
 c.push(next)
 })
 same(y.actual,w.a.labels[id].slice(1),'actual')
 let train={}
 if(i>32)Object.assign(train,{A:[i-33,i-1],B:[0,i-1],big:[i-33,i-1],perm:[i-33,i-1]})
 if(i>=741)train.late=[0,740]
 if(i>=745)train.half=[0,744]
 if(Math.floor(i/33)%2&&i<1452)train.alt=[66*Math.floor(i/66),66*Math.floor(i/66)+32]
 same(y.train,train,'split')
 function record(name,x,m,row,V){
 let z=T[name]??={y:[],a:0,e:0,early:0,late:0,log:zero(12)},d=x-m
 z.a+=x;z.e+=m;z.y.push(d);z[i<741?'early':'late']+=d
 let v=V?sum(V.map(t=>(t-m)**2))/66:m*(1-m)
 if(v>1e-24)for(let l=0;l<12;l++){
 let lam=(l%2?-1:1)*2**(2*Math.floor(l/2)-5)
 let g=V?sum(V.map(t=>Math.exp(lam*(t-x))))/66:(1-m)*Math.exp(-lam*x)+m*Math.exp(lam*(1-x))
 z.log[l]-=Math.log(g)
 }
 if(row){
 ;[x,m,d].forEach((a,k)=>near(row[k],a,'expectation'))
 if(v>1e-24)near(row[3],d/Math.sqrt(v),'standard')
 near(row[4],z.early+z.late,'cumulative')
 }
 }
 function vec(name,V){record(name,V[id],sum(V)/66,y.scores[name],V)}
 function conditional(V,b,k){
 let g=Object.groupBy(idx(66),j=>b.labels[j][k])
 return V.map((x,j)=>{let a=g[b.labels[j][k]];return x-sum(a.map(t=>V[t]))/a.length})
 }
 for(let q of [0,1]){
 let tag=q?'P':'S',b=w.a,o=b.counts[q],x=b.labels[id][q+1],cats=y.categories[q]
 same(Object.keys(cats),Object.keys(o),'categories')
 for(let j of idx(q?325:21)){
 let n=o[j]||0,row=cats[j]
 record(tag+'.'+j,+(x===j),n/66,row?.slice(1))
 if(n){
 let m=new Set(b.labels.filter(r=>r[q+1]===j).flatMap(r=>pairs[r[0]])).size,full=+(m*(m-1)===2*n)
 same([row[0],row[6],row[7]],[n,m,full],'rebuild')
 let a=agg[q][j]??=zero(6);[1,n,full,n*n,x===j?n:0,m].forEach((v,l)=>a[l]+=v)
 }
 }
 let max=Math.max(...Object.values(o)),win=+Object.keys(o).find(t=>o[t]===max)
 let row=y.scores['C.'+tag];same(row.slice(0,2),[win,max],'high');record('C.'+tag,+(x===win),max/66,row.slice(2))
 let hist=zero(7),v=zero(66)
 E.forEach(e=>{let n=new Set(e.map(t=>b.labels[t][q+1])).size;hist[n]++;e.forEach(t=>v[t]+=n)})
 same(w.pools[q],{hist,v},'pools');same(y.poolHist[q],hist,'hist')
 vec('pool.'+tag,conditional(v.map(n=>n/45),b,2))
 for(let [name,[start,end]] of Object.entries(train)){
 let k=name==='big'?1:name==='perm'?2:0,c=cs[k],z=branches[k]
 let a=z.labels.map(r=>{let j=r[q+1]+(q?21:0);return (c[end+1][j]-c[start][j])/Math.sqrt(end+1-start)})
 vec(name+'.'+tag,a);if(q)vec(name+'.I',conditional(a,z,1))
 }
 }
 }
 return {T,changed,actual,agg}
}
module.exports={independent,check,same,near}
if(require.main===module)console.log(independent(input().h).changed)
