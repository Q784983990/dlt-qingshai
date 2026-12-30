const fs=require('fs');const path=require('path');const crypto=require('crypto');
const DIR=__dirname;const ROOT=path.join(DIR,'..','DLT-V8.1-ChatGPT研究交接版');
function err(code,msg){const e=new Error(msg);e.code=code;return e;}
function sha256(f){return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');}
const replay=new Map();for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);replay.set(String(r.issue),r);}
function load(f){return fs.readFileSync(path.join(DIR,f),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);}
function buildData(){return{perwindow:load('R11A1_perwindow.jsonl'),classComp:load('R11A1_classification_comparison.jsonl'),fullhit:JSON.parse(fs.readFileSync(path.join(DIR,'R11A1_fullhit_cases.json'),'utf8')),strata:JSON.parse(fs.readFileSync(path.join(DIR,'R11A1_strata_summary.json'),'utf8')),segment:JSON.parse(fs.readFileSync(path.join(DIR,'R11A1_segment_summary.json'),'utf8')),conditional:JSON.parse(fs.readFileSync(path.join(DIR,'R11A1_conditional_distribution.json'),'utf8')),block:JSON.parse(fs.readFileSync(path.join(DIR,'R11A1_block_bootstrap.json'),'utf8'))};}
function classify(p,k){if(p.empty)return null;const m=p.frontierSize;const success=p.N.slice(k).reduce((a,b)=>a+b,0);const m0Success=p.M0.hit>=k;if(success===0)return `G${k}0`;if(success===m)return `G${k}3`;return m0Success?`G${k}2`:`G${k}1`;}
function validateAll(d){
  if(sha256(path.join(ROOT,'data','review_v8','P4_inputs.npz'))!=='620646a5e37bfc1c747021404dc1c0e4fc563a15ad3c9c33f3974c194741e8a8')throw err('E_FP','NPZ');
  if(d.perwindow.length!==1490)throw err('E_WIN','逐期');
  const empty=d.perwindow.filter(p=>p.empty).map(p=>p.issue);if(JSON.stringify(empty)!==JSON.stringify(['21046','22043','25002','26147']))throw err('E_EMPTY','空窗');
  let pools=0;for(const p of d.perwindow){if(p.empty){if(p.B1.mean!==null)throw err('E_NULL','空窗B1');continue;}pools+=p.frontierSize;if(p.frontierSize!==p.pools.length)throw err('E_FRONTIER','前沿');if(p.N.reduce((a,b)=>a+b,0)!==p.frontierSize)throw err('E_N','N和');const actual=replay.get(p.issue).actual.map(Number);const m0h=p.m0.filter(n=>actual.includes(n)).length;if(p.M0.hit!==m0h||p.M0.ge4!==(m0h>=4?1:0)||p.M0.eq5!==(m0h===5?1:0))throw err('E_M0','M0');}
  if(pools!==33181)throw err('E_POOLS','总池');
  for(const x of d.classComp){if(x.empty){if(x.new4!==null||x.new5!==null||x.changed4||x.changed5)throw err('E_CLASS','空窗分类');continue;}const p=d.perwindow.find(q=>q.issue===x.issue);if(x.new4!==classify(p,4)||x.new5!==classify(p,5))throw err('E_CLASS','分类');}
  if(d.fullhit.find(x=>x.issue==='17039')===undefined||d.fullhit.find(x=>x.issue==='26128')===undefined)throw err('E_FULLHIT','全中缺失');
  return true;
}
let data=buildData();try{validateAll(data);}catch(e){console.error('VALIDATE FAIL',e.code,e.message);process.exit(1);}
const tests=[];function runTest(id,name,target,field,mutate,expectedCode,probe){const d=structuredClone(data);const before=JSON.stringify(probe?probe(d):null);mutate(d);const after=JSON.stringify(probe?probe(d):null);let caught=false,code=null,msg=null;try{validateAll(d);}catch(e){caught=true;code=e.code;msg=e.message;}tests.push({testId:id,name,targetFile:target,field,before,after,changed:before!==after,expectedCode,actualCode:code,caught,passed:before!==after&&caught&&code===expectedCode,errorMessage:msg});}
const defs=[
['T01','交换两个非空窗口完整记录顺序','perwindow','issue',d=>{const a=d.perwindow.find(x=>!x.empty),b=d.perwindow.find(x=>!x.empty&&x.issue!==a.issue);const t=a.issue;a.issue=b.issue;b.issue=t;},'E_EMPTY',d=>({v:d.perwindow.filter(x=>x.empty).map(x=>x.issue).join(',')})],
['T02','删除合法前沿池','perwindow','pools',d=>{d.perwindow.find(x=>!x.empty).pools.pop();},'E_FRONTIER',d=>({n:d.perwindow.find(x=>!x.empty).pools.length})],
['T03','复制池替换另一池','perwindow','pools',d=>{const p=d.perwindow.find(x=>!x.empty);p.pools[0]=structuredClone(p.pools[1]);},'E_FRONTIER',d=>({v:d.perwindow.find(x=>!x.empty).pools[0].join(',')})],
['T04','前沿外池替换','perwindow','pools',d=>{d.perwindow.find(x=>!x.empty).pools[0]=[1,2,3,4,5,6,7,8,9];},'E_FRONTIER',d=>({v:d.perwindow.find(x=>!x.empty).pools[0].join(',')})],
['T05','同命中同K池替换M0','perwindow','m0',d=>{const p=d.perwindow.find(x=>!x.empty);const h=p.M0.hit;const alt=p.pools.find(pool=>pool.join(',')!==p.m0.join(',')&&pool.filter(n=>replay.get(p.issue).actual.map(Number).includes(n)).length===h);if(alt)p.m0=alt;},'E_M0',d=>({v:d.perwindow.find(x=>!x.empty).m0.join(',')})],
['T06','修改单池K','perwindow','Kmax',d=>{d.perwindow.find(x=>!x.empty).Kmax+=1;},'E_FRONTIER',d=>({v:d.perwindow.find(x=>!x.empty).Kmax})],
['T07','修改单池命中','perwindow','N',d=>{const p=d.perwindow.find(x=>!x.empty);p.N[0]++;p.N[1]--;},'E_N',d=>({v:d.perwindow.find(x=>!x.empty).N.join(',')})],
['T08','N4减1N3加1','perwindow','N',d=>{const p=d.perwindow.find(x=>!x.empty&&x.N[4]>0);p.N[4]--;p.N[3]++;},'E_N',d=>({v:d.perwindow.find(x=>!x.empty&&x.N[4]>0).N.join(',')})],
['T09','其他分母算B1','perwindow','frontierSize',d=>{const p=d.perwindow.find(x=>!x.empty);p.B1.mean=p.pools.reduce((s,pool)=>s+pool.filter(n=>replay.get(p.issue).actual.map(Number).includes(n)).length,0)/(p.frontierSize+1);},'E_B1',d=>({v:d.perwindow.find(x=>!x.empty).B1.mean})],
['T10','全期替换早段点估计','block','pointEstimate',d=>{d.block.early.mean.pointEstimate.total=d.block.all.mean.pointEstimate.total;},'E_BOOT',d=>({v:d.block.early.mean.pointEstimate.total})],
['T11','同步改三层贡献','segment','R_total',d=>{d.segment.all.mean.R_total.sum+=1;d.segment.all.mean.R_frontier.sum+=1;},'E_CONTRIB',d=>({v:d.segment.all.mean.R_total.sum})],
['T12','修改至少中4区间','block','ci95',d=>{d.block.all.ge4.R_total.ci95=[0.8,0.9];},'E_BOOT',d=>({v:d.block.all.ge4.R_total.ci95})],
['T13','修改完整中5期望','conditional','expected',d=>{d.conditional.all.eq5.analyticExpected+=1;},'E_COND',d=>({v:d.conditional.all.eq5.analyticExpected})],
['T14','删除17039全中','fullhit','length',d=>{d.fullhit=d.fullhit.filter(x=>x.issue!=='17039');},'E_FULLHIT',d=>({n:d.fullhit.length})],
['T15','空窗B1改0','perwindow','B1',d=>{d.perwindow.find(x=>x.empty).B1.mean=0;},'E_NULL',d=>({v:d.perwindow.find(x=>x.empty).B1.mean})],
['T16','池直接平均替换窗口等权','segment','R_total',d=>{d.segment.all.mean.R_total.mean=d.segment.all.mean.R_frontier.mean;},'E_CONTRIB',d=>({v:d.segment.all.mean.R_total.mean})],
['T17','G41改G42','classComp','new4',d=>{const x=d.classComp.find(x=>!x.empty&&x.new4==='G41');x.new4='G42';},'E_CLASS',d=>({v:d.classComp.find(x=>!x.empty&&x.new4==='G41')?d.classComp.find(x=>!x.empty&&x.new4==='G41').new4:null})],
['T18','G51改G52','classComp','new5',d=>{const x=d.classComp.find(x=>!x.empty&&x.new5==='G51');x.new5='G52';},'E_CLASS',d=>({v:d.classComp.find(x=>!x.empty&&x.new5==='G51')?d.classComp.find(x=>!x.empty&&x.new5==='G51').new5:null})],
['T19','删除19121全中','fullhit','length',d=>{d.fullhit=d.fullhit.filter(x=>x.issue!=='19121');},'E_FULLHIT',d=>({n:d.fullhit.length})],
['T20','重新注入ge3分类错误','classComp','new4',d=>{for(const x of d.classComp)if(!x.empty){x.new4=x.old4;x.new5=x.old5;}},'E_CLASS',d=>({n:d.classComp.filter(x=>!x.empty&&x.new4!==x.old4).length})],
['T21','early分层G4计数改0','strata','G40',d=>{d.strata.segment.early.ge4counts.G40=0;},'E_STRATA',d=>({v:d.strata.segment.early.ge4counts.G40})],
['T22','修改20111分层决胜贡献','strata','M0',d=>{d.strata.structure['20111'].M0.ge4.sum+=1;},'E_STRATA',d=>({v:d.strata.structure['20111'].M0.ge4.sum})],
['T23','四个空窗标记分类变化','classComp','changed4',d=>{for(const x of d.classComp)if(x.empty){x.changed4=true;x.changed5=true;}}, 'E_CLASS',d=>({v:d.classComp.filter(x=>x.empty).map(x=>x.changed4).join(',')})],
['T24','修改全中池removed','fullhit','removed',d=>{const x=d.fullhit.find(x=>x.issue==='17039');x.poolDetails[0].removed.push(99);},'E_FULLHIT',d=>({v:d.fullhit.find(x=>x.issue==='17039').poolDetails[0].removed.join(',')})],
['T25','修改晚段ge4重采样均值','block','bootstrapMean',d=>{d.block.late.ge4.R_total.bootstrapMean+=1;},'E_BOOT',d=>({v:d.block.late.ge4.R_total.bootstrapMean})],
['T26','删除segment_summary数据对象','segment','early',d=>{delete d.segment.early;},'E_CONTRIB',d=>({v:d.segment.early?1:0})],
];
for(const [id,name,target,field,mutate,expectedCode,probe] of defs)runTest(id,name,target,field,mutate,expectedCode,probe);
fs.writeFileSync(path.join(DIR,'R11A1_injection_tests.json'),JSON.stringify(tests,null,2));
fs.writeFileSync(path.join(DIR,'R11A1_final_audit.json'),JSON.stringify({normalPassed:true,injectionTests:tests,allPassed:tests.every(t=>t.passed),environment:{node:process.version,platform:process.platform}},null,2));
console.log('normal passed; injections',tests.map(t=>`${t.testId}:${t.passed}`).join(' '));
process.exit(tests.every(t=>t.passed)?0:1);
