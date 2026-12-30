const {fs,read,load,range,U,zero,sum,data,sha}=require('./base')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function check(x,msg){if(!x)throw Error(msg)}
function rank(f,rev=false){
 let a=rev?U.slice().reverse():U.slice(),t=zero(12),ties=[]
 function take(n,k,g,last=false){
 let r=a.slice().sort((i,j)=>k(i)-k(j)),p=last?r.length-n:n
 ties.push(k(r[p-1])===k(r[p])?r.filter(i=>k(i)===k(r[p])):[])
 for(let i of last?r.slice(-n):r.slice(0,n)){a.splice(a.indexOf(i),1);t[i-1]=g}
 }
 let freq=i=>-f[i-1],dist=i=>Math.abs(f[i-1]-5.5)
 take(2,freq,0)
 let orig=(rev?U.slice().reverse():U.slice()).sort((i,j)=>freq(i)-freq(j))
 take(2,freq,4,true)
 ties[1]=freq(orig[9])===freq(orig[10])?orig.filter(i=>freq(i)===freq(orig[9])):[]
 let m=a.slice().sort((i,j)=>dist(i)-dist(j))
 take(2,dist,2);take(3,freq,1)
 for(let i of a)t[i-1]=3
 let dup=(b,k)=>b.filter(i=>b.filter(j=>k(i)===k(j)).length>1)
 return [t.join(''),[dup(U,freq),dup(m,dist),...ties]]
}
let lookup=Array(25).fill(5)
;[[0,6,12,18,24],[19,17,5,7],[2,10,14,22],[1,23,11,13],[16,8,21,15]].forEach((l,k)=>l.forEach(x=>{check(lookup[x]===5,'overlap');lookup[x]=k}))
function run(){
 let {h,audit}=data()
 if(process.argv[2])process.chdir(process.argv[2])
 check(sha('R18_研究计划.json')==='8e5f2c4472f8acea155711b2933263f0b44cebebf880829d69e3a18d44868fad','plan')
 check(same(load('输入审计'),audit),'audit')
 let {S,P}=load('索引'),M=load('二码四码覆盖矩阵'),{pairs,pools,edges,inv}=M
 check(S.length===21&&new Set(S).size===21&&S.every(s=>/^[012]{6}$/.test(s)&&sum([...s].map(Number))===2),'codes')
 check(P.length===325&&new Set(P).size===325&&P.every(p=>p>=0&&p<625&&p%25>=Math.floor(p/25)),'path codes')
 for(let [x,n,k] of [[pairs,66,2],[pools,495,4]]){
 check(x.length===n,'length'+k);check(new Set(x.map(String)).size===n,'unique'+k)
 check(x.every(y=>y.length===k&&y.every((z,i)=>U.includes(z)&&(!i||z>y[i-1]))),'domain'+k)
 }
 let bits=p=>sum(p.map(x=>1<<x)),b=pairs.map(bits),c=pools.map(bits)
 check(edges.length===495&&inv.length===66&&U.every(x=>pools.filter(p=>p.includes(x)).length===165),'matrix')
 for(let i=0;i<495;i++)check(edges[i].length===6&&same(edges[i],range(66).filter(j=>(b[j]&c[i])===b[j])),'matrix')
 for(let j=0;j<66;j++)check(inv[j].length===45&&same(inv[j],range(495).filter(i=>edges[i].includes(j))),'matrix')
 check(same(load('随机数学基准'),{den:66,numerators:[28,32,6],pools:[210,240,45],mean:2/3,ge1:38/66,full:1/11}),'baseline')
 let files=['逐期五档数据','全部二码回代数据','全部四码池数据','并列规则诊断'].map(n=>read('R18_'+n+'.jsonl').split('\n'))
 check(files.every(x=>x.length===1490),'lines')
 let A=load('动作结构统计'),L=load('完整路径统计'),Z=load('分段汇总')
 for(let k of ['early','late','all']){
 check(sum(A[k].map(x=>x.actual))===Z[k].n&&Z[k].n===({early:741,late:749,all:1490})[k],'segment')
 }
 let tmp=()=>({s:{},p:{},pool:zero(7),paths:zero(7),single:range(25).map(()=>zero(3)),changes:zero(3),actual:zero(3),diff:0,tied:0,bound:zero(4),byNumber:U.map(()=>[zero(5),zero(5),0,0]),changedWindows:0,tv:0})
 let acc={all:tmp(),early:tmp(),late:tmp()}
 for(let i=0;i<1490;i++){
 let [w,B,C,d]=files.map(f=>JSON.parse(f[i])),win=h.slice(i,i+33),[issue,,draw]=h[i+33],flat=win.flatMap(x=>x[2]),freq=a=>U.map(x=>a.filter(y=>x===y).length),f=freq(flat)
 check(w.issue===issue&&issue<=26147,'issue');check(w.window.length===33,'window');check(!w.window.includes(issue),'leak');check(same(w.window,win.map(x=>x[0])),'lag');check(w.removed===win[0][0],'remove')
 check(same(f,w.f)&&sum(f)===66,'freq')
 let [old,ties]=rank(f),u=rank(f,true)[0]
 check(old===w.t&&same(range(5).map(k=>old.split(k).length-1),[2,3,2,3,2]),'tiers')
 check(d.u===u&&same(d.ties,ties)&&same(d.changed,U.filter(x=>u[x-1]!==old[x-1])),'tie')
 check(B.length===66&&d.D.length===66&&C.length===495&&d.changes.length===66,'record count')
 let id=b.indexOf(bits(draw));check(same(w.draw,draw)&&w.id===id,'draw')
 let groups=[{},{},{}],single=zero(25)
 for(let j=0;j<66;j++){
 let pair=pairs[j],g=freq(flat.slice(2).concat(pair))
 check(same(g,B[j][6])&&B[j].length===7&&sum(g)===66,'new freq')
 for(let v=0;v<2;v++){
 let r=v?d.D[j]:B[j],n=rank(g,!!v)[0],p=pair.map(x=>Number((v?u:old)[x-1])*5+Number(n[x-1])),a=p.map(x=>lookup[x]),code=range(6).map(k=>a.filter(x=>x===k).length).join('')
 check(r[0]===n,'joint');check(same(p,r.slice(1,3)),'path');check(r[3]===a.join(''),'action')
 check(S[r[4]]===code&&r[5]===Math.min(...p)*25+Math.max(...p),'structure')
 if(!v)for(let x of p)single[x]++
 for(let k of v?[2]:[0,1]){
 let z=groups[k][r[k===1?5:4]]??=[0,zero(12),[]]
 z[0]++;for(let x of pair)z[1][x-1]++;if(z[2].indexOf(r[5])<0)z[2].push(r[5])
 }
 }
 check(d.changes[j]===[3,4,5].map(k=>Number(B[j][k]!==d.D[j][k])).join(''),'diagnostic')
 }
 groups.forEach((g,k)=>{for(let z of Object.values(g))z.push(12-z[1].filter(x=>!x).length,z[0]/66)
 check(same(g,[w.G,w.L,d.J][k])&&sum(Object.values(g).map(x=>x[0]))===66,'groups')})
 let r=B[id];check(same(w.actual,[r[4],r[5],w.G[r[4]][0],w.L[r[5]][0]])&&same(d.actual,d.D[id].slice(4)),'actual')
 let hist=zero(3),ph=zero(7),sh=zero(7)
 C.forEach((x,k)=>{
 let rows=edges[k].map(j=>B[j]),m=zero(21)
 for(let y of rows)m[y[4]]++
 let q=m.flatMap((n,j)=>n?[10*j+n]:[]),p=new Set(rows.map(y=>y[5])).size,z=c[k]&b[id],hit=z===b[id]?2:z?1:0
 check(same(x,[q.length,p,q,hit]),'pool')
 hist[hit]++;sh[q.length]++;ph[p]++
 })
 check(same(hist,[210,240,45]),'hypergeom')
 for(let t of [acc.all,issue<22001?acc.early:acc.late]){
 for(let [k,key] of [[4,'s'],[5,'p']]){
 let alt=Object.groupBy(d.D,x=>x[k])
 for(let [l,y] of Object.entries(alt)){let z=t[key][l]??=zero(22);z[8]+=y.length;z[9]+=+(d.D[id][k]===+l)}
 for(let [l,[n,h,,m]] of Object.entries(groups[k-4])){
 let z=t[key][l]??=zero(22),yes=+(+l===r[k])
 ;[1,n,yes,m,n*n,n*yes,+(n===m*(m-1)/2)].forEach((x,j)=>z[j]+=x)
 h.forEach((x,j)=>z[10+j]+=x)
 }
 }
 single.forEach((n,j)=>{let a=t.single[j];a[0]+=n;a[1]+=r.slice(1,3).filter(x=>x===j).length;a[2]+=+(n>0)})
 sh.forEach((n,j)=>{t.pool[j]+=n;t.paths[j]+=ph[j]})
 t.diff+=d.changed.length;t.tied+=ties[0].length;t.changedWindows+=+(u!==old)
 t.tv+=sum(S.map((_,j)=>Math.abs((w.G[j]?.[0]||0)-(d.J[j]?.[0]||0))))/132
 for(let j=0;j<4;j++)t.bound[j]+=+(ties[j+2].length>0)
 for(let j=0;j<3;j++){t.actual[j]+=Number(d.changes[id][j]);t.changes[j]+=d.changes.filter(x=>x[j]==='1').length}
 for(let x of U){let j=x-1,z=t.byNumber[j];z[0][old[j]]++;z[1][u[j]]++;z[2]+=+(old[j]!==u[j]);for(let l=0;l<66;l++){let q=pairs[l].indexOf(x);if(q>=0&&B[l][3][q]!==d.D[l][3][q])z[3]++}}
 }
 }
 for(let [k,t] of Object.entries(acc)){
 let N=Z[k].n;t.tv/=N
 for(let a of Object.keys(t))if(!['s','p'].includes(a))check(same(t[a],Z[k][a]),'summary '+a)
 for(let [obj,key,ids] of [[A,'s',range(21)],[L,'p',P]]){
 check(Object.keys(obj[k]).length===ids.length,'summary length')
 for(let j of ids){
 let z=t[key][j]||zero(22),[possible,count,actual,numbers,squares,actualSize,complete,,alt,altActual]=z
 let e={possible,count,actual,numbers,union:z.slice(10),squares,actualSize,alt,altActual,complete,expected:count/66,delta:actual-count/66,avg:count/N,conditional:possible?count/possible:null,share:count/(66*N),cover:possible?numbers/possible:null,altShare:alt/(66*N)}
 check(same(obj[k][j],e),'summary '+key)
 }
 }
 }
 check(read('R18_研究报告.md')===require('./报告')().trim(),'report')
 let md=read('R18_研究报告.md')
 for(let x of [1490*66,1490*495,1490*495*6])check(md.includes(x.toLocaleString('en-US')),'report scale')
 for(let [key,label] of [['s','动作'],['p','路径组合']]){
 let items=Object.values(acc.all[key]),total=j=>sum(items.map(r=>r[j])),m=total(1)/total(0)
 check(md.includes(['全期',label,m.toFixed(2),(100*m/66).toFixed(2)+'%',(total(4)/total(1)).toFixed(2),(total(5)/1490).toFixed(2),(100*total(6)/total(0)).toFixed(2)+'%'].join('|')),'report averages')
 }
 for(let [j,name] of [['pool','种结构'],['paths','种路径组合']]){
 let hist=acc.all[j],mean=sum(hist.map((x,i)=>i*x))/737550
 check(md.includes(mean.toFixed(2)+' '+name),'report pools')
 }
 console.log('PASS')
}
try{run()}catch(e){console.error(e.message.slice(0,160));process.exit(2)}

