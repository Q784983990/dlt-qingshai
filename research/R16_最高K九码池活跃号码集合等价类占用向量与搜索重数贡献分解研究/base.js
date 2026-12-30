const fs=require('fs'),path=require('path'),assert=require('assert/strict'),eq=assert.deepEqual,dir=__dirname,sha=p=>require('crypto').createHash('sha256').update(fs.readFileSync(p)).digest('hex')
let root=path.resolve(process.env.R13_ROOT||path.join(dir,'..')),find=p=>path.join(root,fs.readdirSync(root).find(x=>x.startsWith(p)&&fs.statSync(path.join(root,x)).isDirectory())),R=find('R15_'),prev=f=>require(path.join(R,f)),plan=require('./plan.json')
eq(sha(path.join(dir,'plan.json')),'2f9f9a032badfc470d09df206e3edde974892786876a3bef111e7152a59ad1a9')
eq(sha(path.join(R,'SHA256SUMS.txt')),'ae51613bac1785b969a3d64696c1b6be638b966278c6b1b9ab63c44e4506a97e')
let locked={}
for(let line of fs.readFileSync(path.join(R,'SHA256SUMS.txt'),'utf8').trim().split(/\r?\n/)){
 let [h,name]=line.split('  '),p=path.join(R,name);eq(sha(p),h.toLowerCase());locked[name]={sha256:h.toLowerCase(),bytes:fs.statSync(p).size}
}
const {seq,obj,sum,avg,near,rng,lines,json}=prev('base'),{choose,distribution}=prev('orbit'),{measures}=prev('study'),K=plan.metrics,methods=['B0','A9','VE','VO','VM','VD','M0','B1'],effects=Object.keys(plan.contrasts)
const strata=plan.segments.flatMap(g=>plan.strata.map(t=>g+'.'+t)),match=(w,g)=>{let [seg,level]=g.split('.');return (seg=='all'||seg==w.segment)&&(level=='all'||level==w.level)}
function inputs(alt){
 let A=find('R13-A_'),liveDir=process.env.R16_LIVE||process.env.R15_LIVE||'data'
 process.env.R15_LIVE=path.join(A,'动态快照_26149')
 let data=prev('study').build(alt)
 eq(json(R,'R15_final_audit.json').status,'PASS')
 let stable={...data.audit};delete stable.dynamic
 let live={}
 for(let f of ['dlt_history.csv','dlt_all.csv']){
 let cur=fs.readFileSync(path.join(liveDir,f),'utf8').trim().split(/\r?\n/).slice(1),snap=fs.readFileSync(path.join(A,'动态快照_26149',f),'utf8').trim().split(/\r?\n/).slice(1)
 let by=new Map(cur.map(s=>[s.split(',')[0],s]))
 eq(cur.length,by.size);assert(cur.every((x,i)=>!i||x.slice(0,5)>cur[i-1].slice(0,5)))
 let overlap=snap.filter(s=>by.has(s.slice(0,5)))
 for(let s of overlap)eq(s,by.get(s.slice(0,5)))
 if(f=='dlt_all.csv')eq(overlap.length,snap.length)
 else assert(cur.every(s=>s.slice(0,5)>'26149'||snap.includes(s)||s.slice(0,5)<'26113'))
 live[f]={sha256:sha(path.join(liveDir,f)),records:cur.length,bytes:fs.statSync(path.join(liveDir,f)).size,range:[cur[0].slice(0,5),cur.at(-1).slice(0,5)],matched:overlap.length,snapshot:snap.length,later:cur.filter(x=>x.slice(0,5)>'26149').length}
 }
 let values={perwindow:data.W,frontier_classes:data.details,pool_distributions:data.allPools}
 for(let [key,v] of Object.entries(values)){
 let f='R15_'+key+'.jsonl',rows=lines(R,f)
 eq(rows,v);locked[f].records=v.length;locked[f].range=[v[0].issue,v.at(-1).issue]
 }
 let seeds=lines(find('R14_'),'R14_legal_frontier.jsonl'),cons=lines(find('R13_'),'R13_consensus_details.jsonl')
 return {data,seeds,cons,audit:{...stable,R15:locked,planSHA256:sha(path.join(dir,'plan.json')),live}}
}
function hyper(a,H){let denom=choose(a,9),counts=seq(6).map(x=>choose(H,x)*choose(a-H,9-x));eq(sum(counts),denom);let p=counts.map(x=>x/denom);near(measures(p).mean,9*H/a);return {counts,denom,p}}
function identities(y){
 near(y.retained,y.entry+y.restriction+y.multiplicity)
 near(y.retained,y.entry+y.equalRestriction+y.multiplicityEqual)
 near(y.multiplicity,y.equalOrbit+y.multiplicityEqual)
 near(y.total,y.entry+y.restriction+y.multiplicity+y.decision+y.identity)
}
module.exports={fs,path,dir,assert,eq,sha,plan,seq,obj,sum,avg,near,rng,lines,json,choose,distribution,measures,inputs,K,methods,effects,strata,match,hyper,identities}


