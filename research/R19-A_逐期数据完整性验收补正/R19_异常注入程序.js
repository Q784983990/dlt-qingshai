const {fs,path,eq,put,file}=require('./io'),cp=require('child_process')
const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'R19-')),log=[]
function run(){return cp.spawnSync(process.execPath,['R19_独立验收程序.js',dir],{encoding:'utf8'})}
function inject(n,key,value,expected,line=0){
 let f=file(n),p=path.join(dir,f),s=fs.readFileSync(p,'utf8'),lines=s.split('\n'),old
 if(n.endsWith('.md')){old=key;lines=s.replace(key,value).split('\n')}
 else{
 let a=JSON.parse(lines[line]),parts=key.split('/'),last=parts.pop(),obj=parts.reduce((x,j)=>x[j],a)
 old=obj[last];if(last==='length')old={length:old,removed:obj.at(-1)}
 obj[last]=value;lines[line]=JSON.stringify(a)
 }
 fs.writeFileSync(p,lines.join('\n'))
 let r=run(),actual=r.stderr.trim()
 fs.writeFileSync(p,s)
 eq(r.status,2);eq(actual,expected)
 let recovery=run();eq(recovery.status,0);console.log("PASS",log.length+1,key)
 log.push({restoreExit:recovery.status,id:log.length+1,f,line:n.endsWith('.md')?null:line+1,key,old,value,expected,actual,exit:r.status,blocked:true})
}
try{
for(let f of fs.readdirSync('.').filter(x=>/^R19_.*\.(jsonl?|md)$/.test(x)))fs.copyFileSync(f,path.join(dir,f))
let normal=run();eq(normal.status,0)
let w='回代.jsonl',y='逐期样本外结果.jsonl',a=JSON.parse(fs.readFileSync(file(w),'utf8').split('\n')[0]),r=a.a.labels[0]
inject(w,'issue',26148,'issue')
inject(w,'window/1',16122,'window')
inject(w,'window/32',17001,'leak')
inject(w,'a/old','000000000000','capacity')
inject(w,'big/old',a.a.old,'tie')
inject(w,'a/labels/length',65,'missing')
inject(w,'a/labels/1',r,'duplicate')
inject(w,'a/labels/0/1',(r[1]+1)%21,'structure')
inject(w,'a/labels/0/2',(r[2]+1)%325,'path')
inject(y,'train/A/1',33,'split',33)
inject('随机基准.json','den',65,'baseline')
inject('区块重采样.json','blocks/A.S/ci/0',1,'block')
inject('统计检验.json','0/p',.701,'p')
inject('统计检验.json','0/holm',.008,'Holm')
inject(w,'perm/old',a.perm.old.split('').reverse().join(''),'perm')
inject('研究报告.md','371 项中','372 项中','report')
const original=fs.readFileSync(file(y),'utf8'),source=original.split('\n')
function negative(line,key,expected,change){
 let lines=source.slice(),row=JSON.parse(lines[line-1]),before,after
 if(key==='row'){
  before=JSON.parse(lines[line-1])
  if(change==='delete'){lines.splice(line-1,1);after={deleted:true}}
  if(change==='duplicate'){lines[line-1]=lines[line-2];after=JSON.parse(lines[line-1])}
  if(change==='swap'){before=[before,JSON.parse(lines[line])];[lines[line-1],lines[line]]=[lines[line],lines[line-1]];after=before.slice().reverse()}
 }else{
  let path=key.split('/'),k=path.pop(),obj=path.reduce((a,x)=>a[x],row)
  before=Object.hasOwn(obj,k)?obj[k]:{absent:true}
  if(change===undefined){delete obj[k];after={absent:true}}
  else{obj[k]=change;after=change}
  lines[line-1]=JSON.stringify(row)
 }
 let f=file(y),p=path.join(dir,f)
 fs.writeFileSync(p,lines.join('\n'))
 let r=run(),actual=r.stderr.trim()
 fs.writeFileSync(p,original)
 eq(actual,expected);eq(r.status,2)
 let restored=run();eq(restored.status,0)
 log.push({id:log.length+1,f,line,key,old:before,value:after,expected,actual,exit:r.status,blocked:true,restoreExit:restored.status})
 console.log('PASS',log.length,key)
}
let first=JSON.parse(source[0]),score=JSON.parse(source[33]).scores['A.S']
negative(34,'scores/A.S','score keys @34')
negative(1,'scores/A.S','score keys @1',score)
negative(3,'row','row count','delete')
negative(3,'row','duplicate issue @3','duplicate')
negative(1490,'issue','issue mismatch @1490',26148)
negative(33,'train/A','train keys @33',[0,31])
negative(1,'controls/big','control keys @1')
negative(1,'categories/0/'+Object.keys(first.categories[0])[0],'category keys @1')
negative(34,'scores/A.S','score length @34',score.slice(0,-1))
negative(34,'scores/A.S/4','recursion @34',score[4]+1)
negative(1,'scores/unknown','score keys @1',score)
negative(34,'scores/A.S/0','score numeric @34',null)
negative(1,'poolHist/0/1','pool histogram @1',first.poolHist[0][1]+1)
negative(2,'row','issue order @2','swap')

let restored=run();eq(restored.status,0)
put('异常注入结果',{normal:normal.status,log,restored:restored.status})
console.log('PASS',log.length)
}finally{for(let f of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,f));fs.rmdirSync(dir)}
