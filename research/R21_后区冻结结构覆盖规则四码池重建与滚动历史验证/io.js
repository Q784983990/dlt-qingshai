const fs=require('fs'),path=require('path'),crypto=require('crypto')
process.chdir(__dirname)
let dir=path.resolve(process.argv[2]||'.')
const file=n=>path.join(dir,'R21_'+n+(['逐期四码结果','四码覆盖与并列前沿'].includes(n)?'.jsonl':n==='研究报告'?'.md':'.json')),raw=n=>fs.readFileSync(file(n),'utf8'),get=n=>JSON.parse(raw(n)),put=(n,x)=>fs.writeFileSync(file(n),typeof x==='string'?x:JSON.stringify(x)+'\n'),sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),ck=(x,c)=>{if(!x)throw Error(c)},seq=n=>Array.from({length:n},(_,i)=>i),U=seq(12).map(i=>i+1),obj=(a,f)=>Object.fromEntries(a.map((k,i)=>[k,f(k,i)])),sum=a=>a.reduce((s,x)=>s+x,0),Z=n=>Array(n).fill(0)
function input(){
 let files=[]
 function source(f,h){
 let hash=sha(f);ck(hash===h.toLowerCase(),'fingerprint '+f)
 files.push({path:path.relative(__dirname,f).replaceAll('\\','/'),bytes:fs.statSync(f).size,sha256:hash})
 return fs.readFileSync(f,'utf8').trim()
 }
 let plan=JSON.parse(source(file('研究计划'),'066fbef73b26c8e4ddcdf3968dad5b960192b9d9358d9ab7c4978a76c9461eb7'))
 files[0].path='R21_研究计划.json'
 function lib(prefix,i){
 let a=fs.readdirSync('..',{withFileTypes:true}).filter(x=>x.isDirectory()&&x.name.startsWith(prefix))
 ck(a.length===1,'directory');let root='../'+a[0].name+'/'
 let l=source(root+'SHA256SUMS.txt',plan.hashes[i]),m=Object.fromEntries(l.split(/\r?\n/).map(x=>x.split('  ').reverse()))
 return f=>source(root+f,m[f])
 }
 let r=lib('R18_',0),b=lib('R19-A_',1)
 let rule=JSON.parse(r('R18_研究计划.json')),W=r('R18_逐期五档数据.jsonl').split('\n').map(JSON.parse),M=JSON.parse(r('R18_二码四码覆盖矩阵.json')),H=JSON.parse(r('R18_随机数学基准.json'))
 let warm=r('R18_全部二码回代数据.jsonl').split('\n',33).map(JSON.parse)
 let p=JSON.parse(b('R19_研究计划.json'));b('检验.js')
 ck(p.lambda.join()===plan.lambda.join()&&p.B===plan.B&&p.seed===plan.seed,'R19')
 let [s,an,cover,pick]=['backzone_33roll_frozen_20261224.json','analyze_back_33roll5.py','backzone_next4.py','pick_26149.py'].map((n,i)=>source('V8.1_ChatGPT/data/'+n,plan.hashes[i+2]))
 ck(an.includes('def tiers5b')&&cover.includes('(-x[0], -x[1], x[2])')&&pick.includes('scores[k], -int(k)'),'early source')
 let d=JSON.parse(s),train=d.segments.train_07034_16154,keys=plan.codes
 ck(train.windows===1442&&train.all_pairs===1442*66&&train.frozen_codes.join()===keys.join()&&train.note.includes('1442'),'train')
 let stats=obj(keys,k=>{
 let a=d.structures[k],total=a.train_total_candidates,nonempty=a.train_nonempty,decimal=String(a.train_mean_per_window)
 ck(a.selected&&decimal===(total/1442).toFixed(5)&&s.includes('"train_mean_per_window": '+decimal),'precision')
 return {name:a.actions,total,nonempty,decimal,exact:total+'/1442',mu:total/1442}
 })
 ck(sum(Object.values(d.structures).map(x=>x.train_total_candidates))===95172,'total')
 ck(W.length===1490&&[0,740,741,1489].map(i=>W[i].issue).join()===plan.limits.join(),'limits')
 let axis=W[0].window.concat(W.map(w=>w.issue))
 W.forEach((w,i)=>ck(w.issue<=26147&&w.window.join()===axis.slice(i,i+33).join()&&w.removed===axis[i]&&w.issue>axis[i+32]&&M.pairs[w.id].join()===w.draw.join(),'axis'))
 ck(H.den===66&&H.numerators.join()==='28,32,6'&&H.pools.join()==='210,240,45','H0')
 return {plan,files,rule,M,W,H,warm,stats,keys,train,validation:['validation_total','validation_17001_21150','validation_22001_26147'].map(k=>d.segments[k])}
}
module.exports={fs,path,dir,file,raw,get,put,sha,ck,seq,U,obj,sum,Z,input}
