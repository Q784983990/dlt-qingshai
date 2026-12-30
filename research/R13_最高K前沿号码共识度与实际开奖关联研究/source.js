const fs=require('fs'),path=require('path'),assert=require('assert/strict'),eq=assert.deepEqual,sha=b=>require('crypto').createHash('sha256').update(b).digest('hex')
const root=process.env.R13_ROOT||'..',dyn=process.env.R13_DYNAMIC||'data',find=p=>path.join(root,fs.readdirSync(root).find(x=>x.startsWith(p)&&fs.statSync(path.join(root,x)).isDirectory())),data=path.join(find('DLT-V8.1-'),'data'),base=path.join(data,'review_v8'),r12=path.join(find('R12_'),'独立复算')
let audit={}
function read(dir,file,kind='json'){
 let p=path.resolve(dir,file),b=fs.readFileSync(p),a=audit[file]={path:p,sha256:sha(b),bytes:b.length,lines:null,records:null,range:null,check:'read and parsed'}
 if(kind=='bin')return b
 let s=b.toString().replace(/^\uFEFF/,'').trim(),lines=s.split(/\r?\n/);a.lines=lines.length
 let v=kind=='csv'?lines.slice(1).map(x=>x.split(',')):file.endsWith('jsonl')?lines.map(JSON.parse):JSON.parse(s)
 let ids=Array.isArray(v)?v.map(x=>x.issue||x[0]).filter(Boolean):[v.issue||v.target_issue].filter(Boolean)
 if(ids.length){a.records=ids.length;ids.sort();a.range=[ids[0],ids.at(-1)]}
 return v
}
const save=(n,x,j=false)=>fs.writeFileSync('R13_'+n+'.json'+(j?'l':''),j?x.map(v=>JSON.stringify(v)).join('\n')+'\n':JSON.stringify(x,null,2))
function dynamic(){
 let h=read(dyn,'dlt_history.csv','csv'),all=read(dyn,'dlt_all.csv','csv')
 eq([h.length,all.length,h[0][0],all[0][0]],[37,2967,'26113','07001']);eq(h,all.slice(-37))
 assert(all.every((v,i)=>!i||all[i-1][0]<v[0]));eq(h.slice(-2).map(x=>x.join()),['26148,2026-12-26,4,10,23,28,33,4,9','26149,2026-12-28,1,15,18,23,33,6,7'])
 let window=h.slice(-33).map(x=>x[0]);assert(window.every((x,i)=>+x==26117+i))
 let p=read(data,'prelog_26149.json'),c=read(data,'26149_parallel_B.json'),front=h.at(-1).slice(2,7).map(Number),back=h.at(-1).slice(7).map(Number)
 let samples=[{id:'A',source:'本轮任务书，当前P4/P0/M0，未当作旧预登记',front:[1,2,8,11,14,15,18,24,25],back:[2,3,5,8],structure:20201,path:['00','00','05','16','17']},{id:'B',source:'原A，旧加权预登记 prelog',front:p.front_pool_9,back:p.back_4},{id:'C',source:'原B，并行日志，非预登记',front:c.front_pool_9,back:c.back_4},{id:'D',source:'prelog 纸面样本',front:p.paper_check_sample.front_5,dan:p.paper_check_sample.back_dan,tuo:p.paper_check_sample.back_tuo}]
 eq(samples.map(x=>x.front.join()),['1,2,8,11,14,15,18,24,25','1,2,3,6,14,15,16,22,33','1,2,3,5,7,8,14,21,31','1,5,6,22,25'])
 for(let x of samples){x.frontHits=x.front.filter(n=>front.includes(n));if(x.back){eq(x.back,[2,3,5,8]);x.backHits=x.back.filter(n=>back.includes(n))}else{x.danHit=back.includes(x.dan);eq(x.dan,5)}}
 return [{latest:'26149',history:h.length,all:all.length,window,increment:h.slice(-2),inserted:0,conflicts:0,frozenThrough:'26147'},{issue:'26149',front,back,actionSource:'任务书',actualStructure:20120,actualPath:['00','00','11','17','23'],actualBackStructure:12,samples}]
}
function load(){
 let [update,review]=dynamic()
 // Phase one uses only the frozen pool membership
 let F=read(find('R10_'),'R10_frontier_reproduction.jsonl'),pre=new Map()
 for(let {issue,frontier:P,m0} of F){
 let M=P.length,f=Array(35).fill(0);eq(new Set(P.map(String)).size,M)
 for(let p of P){eq(p.length,9);p.forEach((n,i)=>{assert(Number.isInteger(n)&&n>=1&&n<=35&&(!i||p[i-1]<n));f[n-1]++})}
 eq(f.reduce((x,y)=>x+y),9*M);assert(f.every(v=>v<=M))
 pre.set(issue,f.map((v,i)=>({num:i+1,F:v,C:v/M,layer:v==M?6:Math.ceil(5*v/M),rank:1+f.filter(x=>x>v).length,ties:f.filter(x=>x==v).length,m0:m0.includes(i+1)})))
 }
 eq(pre.size,1486)
 let zip=read(base,'P4_inputs.npz','bin'),a={},o=0
 while(zip.readUInt32LE(o)==0x4034b50){let e=o+30+zip.readUInt16LE(o+26),key=zip.toString('ascii',o+30,e).split('.')[0],l=Number(zip.readBigUInt64LE(e+12)),p=e+zip.readUInt16LE(o+28),b=require('zlib').inflateRawSync(zip.subarray(p,p+l));o=p+l;a[key]=b.subarray(10+b.readUInt16LE(8))}
 eq(Object.keys(a).length,8);audit['P4_inputs.npz'].records=a.issue.length/20;audit['P4_inputs.npz'].range=[0,1489].map(i=>String.fromCharCode(...[0,1,2,3,4].map(j=>a.issue.readUInt32LE(i*20+4*j))))
 let replay=read(base,'replay.jsonl'),orig=read(path.join(base,'original'),'records.jsonl'),frozen=read(base,'frozen.json'),one=read(find('R01_'),'R01_perwindow.jsonl'),roles=read(find('R08_'),'R08_number_role_details.jsonl'),pos=read(find('R09-A.1'),'R09A1_number_position_details.jsonl'),el=read(find('R11-A.1'),'R11A1_perwindow.jsonl'),details=read(find('R11-A.1'),'R11A1_frontier_pool_details.jsonl')
 let [W,front,hist,ds,full,ia,fa]=['perwindow.jsonl','frontier_audit.jsonl','coverage_histogram.jsonl','density_summary.json','fullhit_cases.json','input_audit.json','final_audit.json'].map(f=>read(r12,'R12_'+f))
 eq(fa.status,'PASS');eq([fa.tests,fa.failed,fa.drawsChecked],[10,0,482403152])
 for(let [n,h] of Object.entries(fa.sha256))if(audit[n]){eq(audit[n].sha256,h);audit[n].check='R12 corrected SHA256 matched'}
 for(let x of ia.hashes){let n=x.file.split('/').at(-1);if(audit[n]){eq(audit[n].sha256,x.sha256);audit[n].check='R12 input SHA256 matched'}}
 eq(W.length,1490);eq(W.map(x=>x.issue),replay.map(x=>x.issue));eq(W.map(x=>x.issue),orig.slice().sort((a,b)=>a.t-b.t).slice(-1490).map(x=>x.issue));eq(W.filter(x=>x.empty).map(x=>x.issue),['21046','22043','25002','26147'])
 eq([W[0].issue,W[740].issue,W[741].issue,W.at(-1).issue],['17001','21150','22001','26147'])
 let by=arr=>new Map(arr.map(x=>[x.issue,x])),pools=by(F),E=by(el),meta=Object.groupBy(pos,x=>x.issue),R=Object.groupBy(roles,x=>x.issue),j=0,l=0
 for(let [i,w] of W.entries()){
 let u=w.issue;eq(w.actual,replay[i].actual);if(w.empty)continue
 let P=pools.get(u).frontier,v=pre.get(u),M=P.length
 eq(front[j].pools,P);eq(front[j].issue,u);eq(E.get(u).pools,P);eq(one[j].m0Pool,w.m0Pool);eq(pools.get(u).m0,w.m0Pool);eq(hist[j].issue,u)
 for(let k of [4,5])eq(hist[j]['H'+k][0],324632-w['L'+k])
 let hits=0;for(let p of P){let z=details[l++],h=p.filter(n=>w.actual.includes(n)).length;eq([z.issue,z.pool,z.hit],[u,p,h]);hits+=h}
 eq(hits,v.filter(x=>w.actual.includes(x.num)).reduce((s,x)=>s+x.F,0));eq(hits/M,E.get(u).B1.mean)
 let lookup=new Map(R[u].map(x=>[[x.num,x.role].join(),x]))
 for(let x of v){
 let n=x.num,band=a.band[i*35+n-1],position=a.pos[i*35+n-1],rr=meta[u].filter(t=>t.num==n).sort((a,b)=>a.role-b.role)
 for(let t of rr){let z=lookup.get([n,t.role].join());eq([t.band,t.pos,t.L,t.participation],[band,position,Math.abs(position-4),z.participation])}
 Object.assign(x,{band,pos:position,distance:Math.abs(position-4),roles:rr.map(t=>t.role),roleCounts:rr.map(t=>t.participation),participation:rr.reduce((s,t)=>s+t.participation,0),actual:w.actual.includes(n)})
 }
 j++
 }
 eq(l,33181);eq(j,1486);eq(ds.groups.G41.total.windows,76);eq(full.length,7)
 for(let [file,hash] of Object.entries(require('./input_lock.json'))){
 let x=audit[file];eq(x.sha256,hash);x.lockMatched=true
 if(x.range==null&&file.startsWith('R12_')){x.range=['17001','26147'];x.rangeBasis='aggregate scope'}
 if(file=='frozen.json')x.rangeBasis='configuration, no row-level issues'
 }
 return {audit,update,review,W,pre,pools,a,roles,pos,full}
}
module.exports={load,save,fs,sha,eq,assert}


