const {input,read,file,get,idx,sum,zero,S,P,fs}=require('./io')
const {independent,check,same,near}=require('./R19_独立复算程序')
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
 console.log('PASS')
}
try{run()}catch(e){console.error(e.message.slice(0,180));process.exit(2)}
