const {input,read,file,get,idx,sum,zero,S,P,fs}=require('./io')
const {independent,check,same,near}=require('./R19_独立复算程序')
// R19-A: independent schedule and shape checks precede numerical reconstruction.
const frozenY='104cf1452ad8e51475005443c4914c189d109bdefd9c68405bb5081329576529'
function validateRows(h){
 const lines=n=>{
  let a=fs.readFileSync(file(n+'.jsonl'),'utf8').split(/\r?\n/)
  if(a.at(-1)==='')a.pop()
  check(a.length===1490&&a.every(l=>l.trim()),'row count')
  return a
 }
 let Y=lines('逐期样本外结果'),W=lines('回代'),prev=-1,seen=new Set(),cum=new Map(),nullMask=[]
 const arr=(a,n)=>Array.isArray(a)&&a.length===n
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
 for(let i=0;i<1490;i++){
  let r=JSON.parse(Y[i]),w=JSON.parse(W[i])
  const ok=(v,k)=>check(v,k+' @'+(i+1))
  function keys(x,n,k){ok(obj(x)&&Object.keys(x).length===n.length&&n.every(t=>Object.hasOwn(x,t)),k)}
  keys(r,['issue','train','scores','actual','categories','controls','poolHist'],'top keys')
  ok(Number.isInteger(r.issue),'issue type')
  ok(!seen.has(r.issue),'duplicate issue');seen.add(r.issue)
  ok(r.issue>prev,'issue order');prev=r.issue
  // Check order across adjacent rows even if alignment also fails.
  if(r.issue!==h[i+33][0]&&i<1489){
   let next=JSON.parse(Y[i+1]).issue
   ok(next>=r.issue,'issue order')
  }
  check(w.issue===h[i+33][0],'issue')
  ok(r.issue===w.issue,'issue mismatch')
  ok(arr(r.actual,2)&&r.actual.every(Number.isInteger),'actual pair')
  let tr={}
  if(i>=33){for(let k of ['A','big','perm'])tr[k]=[i-33,i-1];tr.B=[0,i-1]}
  if(i>=741)tr.late=[0,740]
  if(i>=745)tr.half=[0,744]
  if(i<22*66&&i%66>=33){let start=i-i%66;tr.alt=[start,start+32]}
  keys(r.train,Object.keys(tr),'train keys')
  for(let [k,v] of Object.entries(tr))same(r.train[k],v,'split')
  let names=['C.S','C.P','pool.S','pool.P',...Object.keys(tr).flatMap(k=>['S','P','I'].map(t=>k+'.'+t))]
  keys(r.scores,names,'score keys')
  function score(a,k,nullable){
   ok(a.every((v,j)=>Number.isFinite(v)||(j===3&&v===null&&nullable)),'score numeric')
   let [x,e,d,z,c]=a
   ok(Math.abs(x-e-d)<1e-10,'difference')
   ok(Math.abs(c-(cum.get(k)??0)-d)<1e-10,'recursion')
   cum.set(k,c)
  }
  nullMask.push(names.filter(k=>r.scores[k]?.at?.(-2)===null).sort())
  for(let k of names){
   let a=r.scores[k],C=k.startsWith('C.')
   ok(arr(a,C?7:5),'score length')
   if(C)ok(a.slice(0,2).every(Number.isInteger),'C header')
   score(a.slice(-5),k,C?a[1]===66:true)
  }
  keys(r.controls,['big','perm'],'control keys')
  for(let v of Object.values(r.controls))ok(arr(v,2)&&v.every(a=>arr(a,5)&&a.every(Number.isFinite)),'control shape')
  ok(arr(r.categories,2),'category pair')
  ok(arr(r.poolHist,2),'pool pair')
  for(let q of [0,1]){
   let N=q?325:21,g=r.categories[q],o=w.a.counts[q]
   ok(r.actual[q]>=0&&r.actual[q]<N,'actual range')
   keys(g,Object.keys(o),'category keys')
   ok(sum(Object.values(o))===66,'category total')
   for(let [j,a] of Object.entries(g)){
    ok(String(+j)===j&&Number.isInteger(+j)&&+j>=0&&+j<N,'category index')
    ok(arr(a,8)&&Number.isInteger(a[0])&&a[0]>0&&a[0]===o[j]&&Number.isInteger(a[6])&&[0,1].includes(a[7]),'category shape')
    ok(a[1]===+(r.actual[q]===+j)&&a[2]===a[0]/66,'category values')
    ok((a[4]===null)===(a[0]===66),'category residual')
    score(a.slice(1,6),'cat'+q+'.'+j,a[0]===66)
   }
   let a=r.poolHist[q]
   ok(arr(a,7)&&a.every(x=>Number.isInteger(x)&&x>=0)&&sum(a)===495,'pool histogram')
  }
 }
 check(require('crypto').createHash('sha256').update(JSON.stringify(nullMask)).digest('hex')==='f3cd616803834dfc0f6005e8d9e169d3125025e682fbe8d5cdffeac56e1d87da','residual mask')
}

function boot(y,alt){
 let n=y.length,m=alt?n/33:n-32,s=190331
 let values=idx(m).map(j=>{let i=alt?33*j:j;return sum(y.slice(i,i+33))}),rem=n%33,tail=rem?idx(m).map(j=>sum(y.slice(j,j+rem))):[]
 let arr=idx(5000).map(()=>{
 let v=0
 for(let i=0;i<n;i+=33){
 s=(s+1831565813)>>>0
 let z=Math.imul(s^(s>>>15),s|1);z=(z+Math.imul(z^(z>>>7),z|61))^z
 let j=Math.floor(((z^(z>>>14))>>>0)*m/4294967296)
 v+=(i+33>n?tail:values)[j]
 }
 return v/n
 }).sort((a,b)=>a-b)
 let mean=sum(arr)/5000
 return [arr[124],arr[4874],mean,Math.sqrt(sum(arr.map(x=>(x-mean)**2))/4999/5000)]
}
function run(){
 let {h,audit}=input()
 if(process.argv[2])process.chdir(process.argv[2])
 validateRows(h)
 same(get('输入审计'),audit,'audit')
 check(require('./io').sha(file('研究计划.json'))===audit.plan,'plan')
 let base=get('随机基准')
 same([base.den,base.pairs,base.pools,base.hits,base.mean,base.ge1,base.full],[66,66,495,[210,240,45],330/495,285/495,45/495],'baseline')
 near(base.two,1-450/495*449/494,'baseline')
 let stats=get('统计检验'),bl=get('区块重采样')
 same([bl.seed,bl.B,bl.length,Object.keys(bl.blocks).length],[190331,5000,33,371],'block settings')
 near(bl.tailMC,Math.sqrt(.025*.975/5000),'tail')
 check(stats.length===371&&new Set(stats.map(t=>t.id)).size===371,'family')
 let last=0,p0=0
 for(let [j,t] of stats.entries()){
 same(t.ci,bl.blocks[t.id].ci,'block')
 near(t.p,Math.min(1,Math.exp(-t.logE)),'p')
 check(t.p>=p0,'order');p0=t.p
 last=Math.min(1,Math.max(last,t.p*(371-j)));near(t.holm,last,'Holm')
 check(t.reject===(last<=.05)&&t.repeat===(t.reject&&t.early>0&&t.late>0&&t.ci[0]>0),'decision')
 }
 let {T,changed,actual,agg}=independent(h)
 check(Object.keys(T).length===371,'family')
 for(let t of stats){
 let z=T[t.id];check(z&&t.n===z.y.length,'n')
 for(let [a,b] of Object.entries({early:z.early,late:z.late,actual:z.a,expected:z.e,delta:z.a-z.e,effect:(z.a-z.e)/t.n}))near(t[a],b,a)
 let best=Math.max(...z.log),e=best+Math.log(sum(z.log.map(x=>Math.exp(x-best)))/12)
 near(t.logE,e,'e-value')
 let b=bl.blocks[t.id],v=boot(z.y,t.id.startsWith('alt.'))
 ;[...b.ci,b.mean,b.mcSE].forEach((x,i)=>near(x,v[i],'bootstrap'))
 check(t.cross===b.cross&&b.cross===(t.ci[0]<=0&&t.ci[1]>=0),'cross')
 }
 let rows=read(file('回代.jsonl')).split('\n').map(JSON.parse),ys=read(file('逐期样本外结果.jsonl')).split('\n').map(JSON.parse)
 for(let k of [0,1]){
 let ctrl=get(k?'号码重标记对照':'并列规则敏感性'),a=k?'perm':'big'
 same([ctrl.changed,ctrl.actual],[changed[k],actual[k]],'sensitivity')
 let old=0
 for(let q of [0,1]){
 let n=q?325:21,delta=zero(n),hit=0,high=0,budget=0,dist=0,tv=0,labels=0
 rows.forEach((w,i)=>{
 let b=w[a],o=b.counts[q],x=b.labels[w.id][q+1],m=Math.max(...Object.values(o)),j=idx(n).find(t=>o[t]===m),y=+(j===x)
 let diff=sum(idx(n).map(t=>Math.abs((o[t]||0)-(w.a.counts[q][t]||0))))/132
 same(ys[i].controls[a][q],[x,j,m,y,diff],'controls')
 if(!q)old+=idx(12).filter(t=>b.old[t]!==w.a.old[t]).length
 hit+=+(y!==ys[i].scores[q?'C.P':'C.S'][2]);high+=y;budget+=m;dist+=+(diff>0);tv+=diff
 for(let r of b.labels){delta[r[q+1]]--;labels+=+(w.a.labels[r[0]][q+1]!==r[q+1])}
 delta[x]+=66
 })
 for(let [key,v] of Object.entries({hit,high,budget,dist,tv,labels}))near(ctrl[key][q],v,'sensitivity')
 delta.forEach((v,j)=>near(ctrl.delta[q][j],v/66,'control delta'))
 }
 same(ctrl.old,old,'changed')
 let tab=get(k?'完整路径样本外统计':'动作结构样本外统计')
 check(tab.length===(k?325:21),'size')
 tab.forEach((x,j)=>{
 let [possible,count,complete,squares,actualSize,identities]=agg[k][j]||zero(6)
 same(x,{code:(k?P:S)[j],possible,count,complete,squares,actualSize,identities,...stats.find(t=>t.id===(k?'P.':'S.')+j)},'table')
 })
 }
 let md=read(file('研究报告.md'))
 same(md,require('./报告')().trim(),'report')
 for(let id of ['A.S','A.P','A.I','C.S','C.P'])check(md.includes(sum(T[id].y).toFixed(5)),'report value')
 check(require('./io').sha(file('逐期样本外结果.jsonl'))===frozenY,'frozen rows')
 console.log('PASS')
}
try{run()}catch(e){console.error(e.message.slice(0,180));process.exit(2)}
