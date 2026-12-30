const fs=require('fs'),path=require('path'),crypto=require('crypto')
process.chdir(__dirname)
const dir=process.argv[2]?path.resolve(process.argv[2]):__dirname
const check=(ok,k)=>{if(!ok)throw Error(k)},seq=n=>Array.from({length:n},(_,i)=>i),sum=a=>a.reduce((x,y)=>x+y,0),obj=(a,f)=>Object.fromEntries(a.map((k,i)=>[k,f(k,i)]))
const file=n=>path.join(dir,'R20_'+n+(n==='逐期联合参考'?'.jsonl':n==='研究报告'?'.md':'.json')),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const raw=n=>fs.readFileSync(file(n),'utf8'),get=n=>JSON.parse(raw(n)),put=(n,v)=>fs.writeFileSync(file(n),typeof v==='string'?v:JSON.stringify(v)+'\n')
const names=['B0','B1','B1-S','M0','M0-S'],segments=['all','early','late'],titles=['前区理论分布','后区理论分布','联合命中矩阵','重点指标','等预算覆盖'],ids=seq(8).map(i=>'J'+(i+1))
function input(){
 const digest=sha(file('研究计划'));check(digest==='dcbac5284e55dcb71b915efa755c419c74b014edf8098a66c528e31002e897f6','plan')
 const plan=get('研究计划'),files={},data={}
 for(let [key,hash] of Object.entries(plan.sources)){
 let folder=fs.readdirSync('..',{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name.startsWith(key+'_'));check(folder.length===1,key)
 let base=path.join('..',folder[0].name),manifest=path.join(base,'SHA256SUMS.txt')
 check(sha(manifest)===hash,'manifest '+key)
 let known=Object.fromEntries(fs.readFileSync(manifest,'utf8').trim().split(/\r?\n/).map(x=>x.split('  ').reverse()))
 for(let part of ({R15:['perwindow','pool_distributions'],R16:['perwindow','vectors'],R18:['逐期五档数据','随机数学基准','二码四码覆盖矩阵']})[key]){
 let single=['随机数学基准','二码四码覆盖矩阵'].includes(part),n=key+'_'+part,p=n+(single?'.json':'.jsonl'),f=path.join(base,p)
 check((files[p]=sha(f))===known[p].toLowerCase(),'hash '+n)
 let s=fs.readFileSync(f,'utf8').trim()
 data[n]=single?JSON.parse(s):s.split(/\r?\n/).map(JSON.parse)
 }
 }
 let a=data.R15_perwindow,b=data.R16_perwindow,c=data.R18_逐期五档数据
 check([a,b,c].every(x=>x.length===1490),'input size')
 let empty=[]
 a.forEach((w,i)=>{
 let n=+w.issue,u=b[i],r=c[i]
 check(n===+u.issue&&n===r.issue&&n>=17001&&n<=26147&&(!i||n>+a[i-1].issue),'alignment')
 check(w.segment===u.segment&&w.segment===(i<741?'early':'late')&&!!w.empty===!!u.empty,'segment')
 if(w.empty)empty.push(n)
 else check(w.actual.join()===u.actual.join()&&w.actual.length===5,'front match')
 check(r.window.length===33&&r.window.every(x=>x<n)&&r.draw.join()===data.R18_二码四码覆盖矩阵.pairs[r.id].join(),'back match')
 })
 check(empty.join()===plan.empty.join()&&[0,740,741,1489].map(i=>a[i].issue).join()==='17001,21150,22001,26147','boundary')
 return {data,plan,audit:{digest,manifests:plan.sources,files,range:plan.range,empty,raw:1490,front:1486,back:1490,common:1486,afterCutoff:0}}
}
module.exports={fs,path,dir,check,seq,sum,obj,file,sha,raw,get,put,names,segments,titles,ids,input}
