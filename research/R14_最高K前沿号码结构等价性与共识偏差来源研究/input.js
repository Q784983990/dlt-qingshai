const fs=require('fs'),path=require('path'),assert=require('assert/strict'),eq=assert.deepEqual,sha=f=>require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const root=path.resolve(process.env.R13_ROOT||path.join(__dirname,'..')),find=p=>path.join(root,fs.readdirSync(root).find(x=>x.startsWith(p)&&fs.statSync(path.join(root,x)).isDirectory())),A=find('R13-A_'),R=find('R13_')
const sum=v=>v.reduce((s,x)=>s+x,0),avg=v=>v.length?sum(v)/v.length:null,seq=n=>Array.from({length:n},(_,i)=>i),obj=(a,f)=>Object.fromEntries(a.map(k=>[k,f(k)])),near=(x,y)=>assert(Math.abs(x-y)<1e-9,[x,y].join('/')),stats=v=>({n:v.length,sum:v.length?sum(v):null,mean:avg(v)}),plan=require('./plan.json')
const get=(d,f)=>fs.readFileSync(path.join(d,f),'utf8').trim(),read=(d,f)=>JSON.parse(get(d,f)),lines=(d,f)=>get(d,f).split(/\r?\n/).map(JSON.parse)
function input(){
 const lock=path.join(A,'SHA256SUMS.txt');eq(sha(lock),'16a8e65f199c0f738807c2ffb19a9e139be25b4b1761a44d686c9008f821a044')
 for(let row of get(A,'SHA256SUMS.txt').split(/\r?\n/)){let [hash,f]=row.split('  ');eq(sha(path.join(A,f)),hash.toLowerCase())}
 let {inputs,src}=require(path.join(A,'base.js')).input(),audit=inputs.inputs
 function record(d,f,n,range){let p=path.join(d,f);audit[f]={path:p,sha256:sha(p),bytes:fs.statSync(p).size,records:n,range}}
 let w=lines(R,'R13_perwindow.jsonl'),details=lines(R,'R13_consensus_details.jsonl'),pairs=lines(R,'R13_pair_details.jsonl'),L4=new Map()
 for(let [f,v] of Object.entries({perwindow:w,consensus_details:details,pair_details:pairs})){record(R,'R13_'+f+'.jsonl',v.length,[v[0].issue,v.at(-1).issue])}
 for(let d of [A,R])for(let n of d==A?['R13A_input_audit','R13A_final_audit','R13A_summary_field_audit']:['R13_pair_summary','R13_entry_internal_decomposition','R13_final_audit']){
 let f=n+'.json',z=read(d,f);record(d,f,1,['17001','26147']);if(n.endsWith('final_audit'))eq(z.status,'PASS')
 if(n=='R13_pair_summary')eq(z.all.L4.comparable,4199)
 if(n=='R13_entry_internal_decomposition')near(z.all.B.mean.point,.041690070)
 if(n=='R13A_summary_field_audit')for(let [key,x] of Object.entries(z.files))eq(x.sha256,sha(path.join(R,key)))
 }
 let original=path.dirname(audit['P4_inputs.npz'].path);record(original,'replay.py',get(original,'replay.py').split(/\r?\n/).length,null)
 for(let [k,x] of Object.entries(audit)){eq(sha(x.path),x.sha256);if(x.records===null&&k.endsWith('.json'))x.records=1}
 for(let [i,t] of w.entries()){eq(t.issue,src.W[i].issue);eq(t.actual,src.W[i].actual);eq(t.segment,i<741?'early':'late');if(i)assert(t.issue>w[i-1].issue)}
 for(let p of pairs)if(p.level=='L4')L4.set(p.issue,p.rows)
 eq(L4.size,1486);eq(details.length,52010)
 for(let x of details){let {issue,M,...v}=x;eq(v,src.pre.get(issue)[x.num-1]);eq(M,src.pools.get(issue).frontier.length)}
 let live=process.env.R14_LIVE||'data',dynamic={}
 for(let k of ['dlt_history.csv','dlt_all.csv']){
 let a=audit[k];if(fs.existsSync(path.join(live,k))){
 let txt=get(live,k).split(/\r?\n/),ix=txt.findIndex(l=>l.startsWith('26149,'));if(ix>=0)eq(txt.slice(ix-32,ix+1),get(path.dirname(a.path),k).split(/\r?\n/).slice(-33))
 dynamic[k]={latest:txt.at(-1).split(',')[0],through26149:ix>=0?'matched last 33':'snapshot only',sha256:sha(path.join(live,k)),bytes:fs.statSync(path.join(live,k)).size,records:txt.length-1,range:[txt[1].split(',')[0],txt.at(-1).split(',')[0]]}
 }}
 return {src,w,L4,audit:{files:audit,dynamic,snapshot:src.update,planHash:sha(path.join(__dirname,'plan.json')),r13aManifest:sha(lock)}}
}
module.exports={input,fs,path,assert,eq,sha,sum,avg,seq,obj,near,stats,plan,read,lines}
