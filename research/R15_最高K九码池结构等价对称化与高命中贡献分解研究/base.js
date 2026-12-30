const fs=require('fs'),path=require('path'),assert=require('assert/strict'),eq=assert.deepEqual,dir=__dirname,sha=f=>require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const root=path.resolve(process.env.R13_ROOT||path.join(dir,'..')),find=p=>path.join(root,fs.readdirSync(root).find(x=>x.startsWith(p)&&fs.statSync(path.join(root,x)).isDirectory())),A=find('R13-A_'),R=find('R14_'),plan=require('./plan.json')
const read=(d,f)=>fs.readFileSync(path.join(d,f),'utf8').trim(),lines=(d,f)=>read(d,f).split(/\r?\n/).map(JSON.parse),json=(d,f)=>JSON.parse(read(d,f)),seq=n=>Array.from({length:n},(_,i)=>i),obj=(ks,fn)=>Object.fromEntries(ks.map(k=>[k,fn(k)])),sum=v=>v.reduce((a,b)=>a+b,0),avg=v=>v.length?sum(v)/v.length:null,near=(x,y)=>assert(Math.abs(x-y)<1e-9,JSON.stringify([x,y]))
function rng(seed){return ()=>{let t=seed=(seed+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function input(){
 const guard=(d,f,h)=>eq(sha(path.join(d,f)),h)
 guard(dir,'plan.json','e11922c50c1176018ca4a566e99a45c54c7f2246ff09fbea4c9566e30120f485')
 let locked={}
 for(let [d,h] of [[R,'8ca948321a228a1c6ca023ed413ef9e16c3575b36753e016d6c01d47543a2d7e'],[A,'16a8e65f199c0f738807c2ffb19a9e139be25b4b1761a44d686c9008f821a044']]){
 guard(d,'SHA256SUMS.txt',h)
 for(let row of read(d,'SHA256SUMS.txt').split(/\r?\n/)){let [hash,file]=row.split('  ');guard(d,file,hash.toLowerCase());locked[path.basename(d)+'/'+file]={sha256:hash.toLowerCase(),bytes:fs.statSync(path.join(d,file)).size}}
 }
 const {inputs,src}=require(path.join(A,'base.js')).input(),R13=find('R13_'),old=lines(R13,'R13_perwindow.jsonl'),history=lines(R,'R14_perwindow.jsonl'),legal=lines(R,'R14_legal_frontier.jsonl'),classes=lines(R,'R14_equivalence_classes.jsonl'),pairs=lines(R,'R14_equivalence_pairs.jsonl')
 for(let [file,v] of Object.entries({R13_perwindow:old,R14_perwindow:history,R14_legal_frontier:legal,R14_equivalence_classes:classes,R14_equivalence_pairs:pairs})){
 let p=path.join(file.startsWith('R13')?R13:R,file+'.jsonl');inputs.inputs[file]={path:p,sha256:sha(p),bytes:fs.statSync(p).size,records:v.length,range:[v[0].issue,v.at(-1).issue]}
 }
 eq(history.length,1490);eq(old.length,1490);eq([legal.length,classes.length,pairs.length],[1486,1486,1486])
 eq(json(R,'R14_final_audit.json').status,'PASS');eq(json(A,'R13A_final_audit.json').status,'PASS')
 let live=process.env.R15_LIVE||'data',dynamic={}
 for(let f of ['dlt_history.csv','dlt_all.csv']){
 let snap=read(path.join(A,'动态快照_26149'),f).split(/\r?\n/).slice(1),v=read(live,f).split(/\r?\n/).slice(1),index=new Map(v.map(x=>[x.split(',')[0],x]))
 eq(index.size,v.length);assert(v.every((x,i)=>!i||x.slice(0,5)>v[i-1].slice(0,5)))
 let overlap=snap.filter(x=>index.has(x.slice(0,5)));for(let x of overlap)eq(index.get(x.slice(0,5)),x)
 if(f=='dlt_all.csv'){eq(overlap.length,snap.length);eq(v.filter(x=>x.slice(0,5)>='17001'&&x.slice(0,5)<='26147').map(x=>x.slice(0,5)),history.map(x=>x.issue))}
 dynamic[f]={sha256:sha(path.join(live,f)),records:v.length,bytes:fs.statSync(path.join(live,f)).size,range:[v[0].slice(0,5),v.at(-1).slice(0,5)],matched:overlap.length,snapshot:snap.length,later:v.filter(x=>x.slice(0,5)>'26149').length}
 }
 return {src,old,history,legal,classes,pairs,audit:{...inputs,locked,dynamic,planSHA256:sha(path.join(dir,'plan.json')),scope:['17001','26147']}}
}
module.exports={fs,path,assert,eq,dir,sha,plan,read,lines,json,seq,obj,sum,avg,near,rng,input}
