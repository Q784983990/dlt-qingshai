const {fs,eq,save,plan,range,U,zero,sum,data}=require('./base')
function comb(a,n){return n?a.flatMap((x,i)=>comb(a.slice(i+1),n-1).map(y=>[x,...y])):[[]]}
let pairs=comb(U,2),pools=comb(U,4),inv=pairs.map(()=>[]),edges=pools.map((p,i)=>pairs.flatMap(([a,b],j)=>{if(p.includes(a)&&p.includes(b)){inv[j].push(i);return [j]}return []}))
save('二码四码覆盖矩阵',{pairs,pools,edges,inv})
let codes=(n)=>range(n).flatMap(i=>range(n-i).map(j=>[i,i+j]))
let S=codes(6).map(([a,b])=>{let x=zero(6);x[a]++;x[b]++;return x.join('')}),P=codes(25).map(([a,b])=>a*25+b)
function tiers(f,d){
 let order=(a,key)=>a.slice().sort((x,y)=>key(x)-key(y)||d*(x-y)),rank=order(U,i=>-f[i-1]),mid=order(rank.slice(2,10),i=>Math.abs(2*f[i-1]-11)).slice(0,2),rest=rank.slice(2,10).filter(i=>!mid.includes(i)),groups=[rank.slice(0,2),rest.slice(0,3),mid,rest.slice(3),rank.slice(10)]
 return U.map(i=>groups.findIndex(g=>g.includes(i))).join('')
}
function ties(f){
 let key=i=>f[i-1],dist=i=>Math.abs(2*key(i)-11),a=U.slice().sort((x,y)=>key(y)-key(x)),m=a.slice(2,10).sort((x,y)=>dist(x)-dist(y)||x-y),b=a.slice(2,10).filter(x=>!m.slice(0,2).includes(x))
 function cut(g,n,k){return k(g[n-1])===k(g[n])?g.filter(x=>k(x)===k(g[n])):[]}
 let tied=(g,k)=>g.filter(x=>g.some(y=>x!==y&&k(x)===k(y)))
 return [tied(U,key),tied(m,dist),cut(a,2,key),cut(a,10,key),cut(m,2,dist),cut(b,3,key)]
}
function entry(pair,old,t){
 let path=pair.map(x=>5*old[x-1]+Number(t[x-1])),act=path.map(p=>+plan.map[Math.floor(p/5)][p%5]),s=zero(6)
 for(let a of act)s[a]++
 return [t,...path,act.join(''),S.indexOf(s.join('')),25*Math.min(...path)+Math.max(...path)]
}
function group(b,k){
 let g={}
 b.forEach((r,j)=>{let a=g[r[k]]??=[0,zero(12),[]];a[0]++;for(let x of pairs[j])a[1][x-1]++;if(!a[2].includes(r[5]))a[2].push(r[5])})
 for(let a of Object.values(g))a.push(a[1].filter(Boolean).length,a[0]/66)
 return g
}
let {h,audit}=data();save('输入审计',audit);save('索引',{S,P});save('随机数学基准',{den:66,numerators:[28,32,6],pools:[210,240,45],mean:2/3,ge1:38/66,full:1/11})
let names=['逐期五档数据','全部二码回代数据','全部四码池数据','并列规则诊断'],fds=names.map(n=>fs.openSync('R18_'+n+'.jsonl','w'))
for(let i=33;i<h.length;i++){
 let w=h.slice(i-33,i),issue=h[i][0],f=zero(12)
 for(let r of w)for(let x of r[2])f[x-1]++
 let t=tiers(f,1),u=tiers(f,-1),B=[],D=[]
 for(let p of pairs){
 let g=f.slice();for(let x of w[0][2])g[x-1]--;for(let x of p)g[x-1]++
 let a=entry(p,t,tiers(g,1)),b=entry(p,u,tiers(g,-1))
 B.push([...a,g]);D.push(b)
 }
 let G=group(B,4),L=group(B,5),J=group(D,4)
 let C=edges.map(e=>{
 let counts={},paths=new Set()
 for(let j of e){let s=B[j][4];counts[s]=(counts[s]||0)+1;paths.add(B[j][5])}
 return [Object.keys(counts).length,paths.size,Object.entries(counts).map(([s,n])=>+s*10+n)]
 })
 let draw=h[i][2],id=pairs.findIndex(p=>String(p)===String(draw)),r=B[id]
 C.forEach((c,j)=>c.push(pools[j].filter(x=>draw.includes(x)).length))
 let records=[{issue,window:w.map(x=>x[0]),removed:w[0][0],f,t,draw,id,actual:[r[4],r[5],G[r[4]][0],L[r[5]][0]],G,L},B,C,{u,ties:ties(f),changed:U.filter(x=>t[x-1]!==u[x-1]),D,J,changes:B.map((r,j)=>[3,4,5].map(k=>+(r[k]!==D[j][k])).join('')),actual:D[id].slice(4)}]
 records.forEach((x,k)=>fs.writeSync(fds[k],JSON.stringify(x)+'\n'))
}
fds.forEach(x=>fs.closeSync(x))
console.log('1490 completed')
