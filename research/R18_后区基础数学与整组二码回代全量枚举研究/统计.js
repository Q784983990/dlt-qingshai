const {fs,read,load,save,range,U,zero,sum}=require('./base')
const {S,P}=load('索引'),{pairs}=load('二码四码覆盖矩阵')
function lines(n){return read('R18_'+n+'.jsonl').split('\n')}
let files=['逐期五档数据','全部二码回代数据','全部四码池数据','并列规则诊断'].map(lines)
function empty(){return {n:0,s:range(21).map(item),p:Object.fromEntries(P.map(x=>[x,item()])),single:range(25).map(()=>[0,0,0]),pool:zero(7),paths:zero(7),tied:0,bound:zero(4),diff:0,changes:zero(3),actual:zero(3),byNumber:U.map(()=>[zero(5),zero(5),0,0]),tv:0,changedWindows:0}}
function item(){return {possible:0,count:0,actual:0,numbers:0,union:zero(12),squares:0,actualSize:0,alt:0,altActual:0,complete:0}}
let all=empty(),early=empty(),late=empty()
for(let i=0;i<1490;i++){
 let [w,b,c,d]=files.map(f=>JSON.parse(f[i]))
 for(let a of [all,i<741?early:late]){
 a.n++
 for(let [g,key] of [[w.G,'s'],[w.L,'p']])for(let [id,[n,h,l,m]] of Object.entries(g)){
 let z=a[key][id];z.possible++;z.count+=n;z.numbers+=m;z.squares+=n*n;z.complete+=+(m*(m-1)===2*n)
 h.forEach((v,j)=>z.union[j]+=v)
 if(+id===w.actual[key==='s'?0:1]){z.actual++;z.actualSize+=n}
 }
 for(let [id,[n]] of Object.entries(d.J))a.s[id].alt+=n
 a.s[d.actual[0]].altActual++;for(let x of d.D)a.p[x[5]].alt++;a.p[d.actual[1]].altActual++
 a.tv+=sum(range(21).map(k=>Math.abs((w.G[k]?.[0]||0)-(d.J[k]?.[0]||0))))/132
 let seen=new Set()
 b.forEach((r,j)=>{
 for(let k of [1,2]){
 let x=a.single[r[k]];x[0]++;x[1]+=+(j===w.id);seen.add(r[k])
 a.byNumber[pairs[j][k-1]-1][3]+=+(r[3][k-1]!==d.D[j][3][k-1])
 }
 })
 for(let j of seen)a.single[j][2]++
 for(let [s,p] of c){a.pool[s]++;a.paths[p]++}
 a.tied+=d.ties[0].length;a.diff+=d.changed.length;a.changedWindows+=+(d.changed.length>0)
 d.ties.slice(2).forEach((x,k)=>a.bound[k]+=+(x.length>0))
 for(let j=0;j<12;j++){let x=a.byNumber[j];x[0][+w.t[j]]++;x[1][+d.u[j]]++;x[2]+=+(w.t[j]!==d.u[j])}
 for(let k=0;k<3;k++){a.changes[k]+=sum(d.changes.map(s=>+s[k]));a.actual[k]+=+d.changes[w.id][k]}
 }
}
let seg={all,early,late}
for(let a of Object.values(seg)){
 for(let z of [...a.s,...Object.values(a.p)]){
 z.expected=z.count/66;z.delta=z.actual-z.expected;z.avg=z.count/a.n;z.conditional=z.possible?z.count/z.possible:null;z.share=z.count/(66*a.n);z.cover=z.possible?z.numbers/z.possible:null;z.altShare=z.alt/(66*a.n)
 }
 a.tv/=a.n
}
for(let [k,n] of [['s','动作结构统计'],['p','完整路径统计']])save(n,Object.fromEntries(Object.entries(seg).map(([g,a])=>[g,a[k]])))
for(let a of Object.values(seg)){delete a.s;delete a.p}
save('分段汇总',seg)

