const {get,raw,ck,obj,sum,seq,Z,sha,file}=require('./io')
const rebuild=require('./R21_独立复算程序')
function match(a,b,k){
 if(typeof b==='number')ck(Number.isFinite(a)&&(Number.isInteger(b)?a===b:Math.abs(a-b)<1e-9),k)
 else if(!b||typeof b!=='object')ck(a===b,k)
 else{
 ck(a&&typeof a==='object'&&Array.isArray(a)===Array.isArray(b),k)
 if(Array.isArray(b))ck(a.length===b.length,k+'.length')
 else ck(Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(j=>Object.hasOwn(a,j)),k+'.keys')
 for(let j of Object.keys(b))match(a[j],b[j],k+'.'+j)
 }
}
function split(a){
 let v=a.filter(x=>x.four),n=v.length,hist=Z(3),actual=Z(3),candidates=0,covered=0,targetHits=0
 for(let x of v){
 hist[x.result.Y]++;actual[0]+=+x.result.full;actual[1]+=+(x.result.Y>0);actual[2]+=x.result.Y
 candidates+=x.N[x.target];covered+=x.inside.filter(p=>p[2]===x.target).length;targetHits+=+x.result.targetHit
 }
 let expected=[45,285,330].map(x=>x*n/495)
 function ties(key){
 let h=Object.groupBy(v,x=>x[key]),hist=obj(Object.keys(h),k=>h[k].length)
 return {hist,mean:sum(Object.keys(h).map(k=>k*hist[k]))/n,multiple:n-(hist[1]||0)}
 }
 return {raw:a.length,n,coverage:n/a.length,empty:a.filter(x=>!x.four).map(x=>x.issue),hist,actual,expectedHist:[210,240,45].map(x=>n*x/495),expected,delta:expected.map((x,i)=>actual[i]-x),rates:actual.map(x=>x/n),candidates,covered,targetHits,cTies:ties('cTies'),finalTies:ties('finalTies')}
}
function testStats(rows,g){
 let lambda=[1/32,1/8,1/2,2,8,32],v=rows.filter(x=>x.four)
 let family=['Dfull','Dge1','Dmean'].map((id,j)=>{
 let logs=lambda.map(l=>{
 let mu=[1/11,19/33,2/3][j],mgf=sum([210,240,45].map((a,y)=>a/495*Math.exp(l*([+(y===2),+(y>0),y][j]-mu))))
 let c=0,b=0;for(let x of v){let term=l*x.result[id]-Math.log(mgf)-b,t=c+term;b=(t-c)-term;c=t}
 return c
 })
 let E=sum(logs.map(Math.exp))/6,p=Math.min(1,1/E)
 let all=v.map(x=>x.result[id]).sort((a,b)=>b-a),d=g.all.delta[j]
 return {id,logs,E,logE:Math.log(E),p,effect:d/v.length,delta:d,early:g.early.delta[j],late:g.late.delta[j],positiveCount:all.filter(y=>y>0).length,trimDelta:sum(all.slice(33))}
 })
 let sorted=family.map(x=>x.p).sort((a,b)=>a-b)
 for(let x of family){
 x.holm=Math.min(1,Math.max(...sorted.map((p,i)=>p<=x.p?p*(3-i):0)))
 x.pass=x.holm<=.05&&[x.delta,x.early,x.late,x.trimDelta].every(t=>t>0)
 }
 return {lambda,primary:'Dfull',family,pass:family[0].pass}
}
function bootstrap(rows){
 let B=5000,seed=190331,s=seed,ids=['Dfull','Dge1','Dmean'],prefix=[[0,0,0,0]]
 for(let x of rows){
 let y=x.result?.Y
 let row=x.result?[1,11*+(y===2)-1,33*+(y>0)-19,3*y-2]:Z(4)
 prefix.push(row.map((v,i)=>v+prefix.at(-1)[i]))
 }
 let reps=seq(B).map(()=>{
 let v=Z(4)
 for(let j=0;j<46;j++){
 s=(s+1831565813)>>>0;let z=Math.imul(s^(s>>>15),s|1);z=(z+Math.imul(z^(z>>>7),z|61))^z
 let x=Math.floor(((z^(z>>>14))>>>0)*1458/4294967296),end=x+(j===45?5:33)
 for(let i=0;i<4;i++)v[i]+=prefix[end][i]-prefix[x][i]
 }
 return v
 })
 let sizes=reps.map(x=>x[0])
 return {B,seed,length:33,denRange:[Math.min(...sizes),Math.max(...sizes)],tailMC:Math.sqrt(.025*.975/B),summary:obj(ids,(k,i)=>{
 let a=reps.map(x=>x[i+1]/x[0]/[11,33,3][i]).sort((a,b)=>a-b),mean=sum(a)/B,sd=Math.sqrt((sum(a.map(x=>x*x))-B*mean**2)/(B-1))
 return {mean,sd,mcSE:sd/Math.sqrt(B),ci:[a[124],a[4874]]}
 })}
}
function run(){
 const {src,rows,front,checks,roundedChanges,tieR}=rebuild(),{plan,files,stats,train,keys,validation,W}=src
 match(get('输入审计'),{files,verifier:require('./io').sha('R21_独立验收程序.js'),range:plan.limits,targets:1490,preheat:W[0].window,source:'R18旧频次＋首对指示−首对回代频次还原移出二码，预热仅33期'},'audit')
 match(get('等预算统计'),{label:'H0：495池等权，每个出号窗口一个四码池',counts:[210,240,45],prob:[210/495,240/495,45/495],mean:330/495,variance:420/495-(2/3)**2,ge1:285/495,full:45/495},'H0')
 let issued=rows.filter(r=>r.four),byC=Object.groupBy(issued,x=>x.maxC)
 let g={all:split(rows),early:split(rows.slice(0,741)),late:split(rows.slice(741)),issued:split(issued),noCandidate:{n:2,issues:[19083,21025],hits:null,budget:0,factor:1},byC:obj(Object.keys(byC),k=>split(byC[k]))}
 let audit=validation.map((a,i)=>{
 let v=[g.all,g.early,g.late][i]
 let byCode=obj(keys,k=>{let x=a.selected_structure_counts[k],w=issued.filter(t=>t.target===k&&(!i||t.segment===(i===1?'early':'late')))
 let t=[x.windows,x.candidate_total,x.hits];match([w.length,sum(w.map(t=>t.N[k])),w.filter(t=>t.result.targetHit).length],t,'legacy');return t})
 return {actual:[v.raw,v.n,v.empty.length,v.candidates,v.targetHits],ref:[a.windows,a.covered,a.empty,a.selected_candidate_total,a.hits],consistent:true,byCode}
 })
 match(get('冻结规则核对'),{train,stats,keys,ties:plan.ties,precision:plan.precision,roundedChanges,tieR,audit},'rule')
 match(get('分段汇总'),g,'groups')
 for(let [key,expected,tag] of [['逐期四码结果',rows,'rows'],['四码覆盖与并列前沿',front,'front']]){
 let lines=raw(key).split('\n');if(lines.at(-1)==='')lines.pop()
 ck(lines.length===1490,'size')
 let prev=0
 lines.forEach((l,i)=>{
 let r=JSON.parse(l)
 ck(JSON.stringify(r)===l,'canonical')
 ck(r.issue<=26147,'future');ck(r.issue>prev,'order');prev=r.issue
 match(r,expected[i],tag+'.'+i)
 })
 }
 match(get('统计检验'),testStats(rows,g),'tests')
 match(get('区块重采样'),bootstrap(rows),'blocks')
 let md=raw('研究报告')
 ck(md===require('./报告')(),'report')
 ck(md.includes('完整中 2 共 '+g.all.actual[0]+' 期')&&md.includes(g.all.hist.join('/'))&&md.includes(g.all.expected[0].toFixed(5)),'report numbers')
 return checks
}
module.exports=run
if(require.main===module)try{console.log('PASS',run().length)}catch(e){console.error(e.message);process.exit(2)}

