// R11 独立验收与16项异常注入
const fs=require('fs');const path=require('path');const crypto=require('crypto');
const DIR=__dirname;const ROOT=path.join(DIR,'..','DLT-V8.1-ChatGPT研究交接版');
function err(code,msg){const e=new Error(msg);e.code=code;return e;}
function sha256(f){return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');}
const replay=new Map();for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);replay.set(String(r.issue),r);}
function load(f){return fs.readFileSync(path.join(DIR,f),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);}
function buildData(){return{perwindow:load('R11_perwindow.jsonl'),poolDetails:load('R11_frontier_pool_details.jsonl'),fullhit:JSON.parse(fs.readFileSync(path.join(DIR,'R11_fullhit_cases.json'),'utf8')),highhit:JSON.parse(fs.readFileSync(path.join(DIR,'R11_highhit_opportunity.json'),'utf8')),uniform:JSON.parse(fs.readFileSync(path.join(DIR,'R11_uniform_reference.json'),'utf8')),contrib:JSON.parse(fs.readFileSync(path.join(DIR,'R11_contribution_decomposition.json'),'utf8')),segment:JSON.parse(fs.readFileSync(path.join(DIR,'R11_segment_summary.json'),'utf8')),block:JSON.parse(fs.readFileSync(path.join(DIR,'R11_block_bootstrap.json'),'utf8')),conditional:JSON.parse(fs.readFileSync(path.join(DIR,'R11_conditional_distribution.json'),'utf8'))};}
function validateAll(d){
  if(sha256(path.join(ROOT,'data','review_v8','P4_inputs.npz'))!=='620646a5e37bfc1c747021404dc1c0e4fc563a15ad3c9c33f3974c194741e8a8')throw err('E_FP','NPZ指纹');
  if(sha256(path.join(ROOT,'data','review_v8','replay.jsonl'))!=='3c66681dd0f4ad37a6fb090ba9eed58babca55ed0c845b563537ddc3618091db')throw err('E_FP','replay指纹');
  if(d.perwindow.length!==1490)throw err('E_WIN','逐期数');
  const empty=d.perwindow.filter(p=>p.empty).map(p=>p.issue);if(JSON.stringify(empty)!==JSON.stringify(['21046','22043','25002','26147']))throw err('E_EMPTY','空窗');
  let pools=0;for(const p of d.perwindow){if(p.empty)continue;if(p.frontierSize!==p.pools.length)throw err('E_FRONTIER','前沿规模');pools+=p.frontierSize;const Nsum=p.N.reduce((a,b)=>a+b,0);if(Nsum!==p.frontierSize)throw err('E_N','N和错误 '+p.issue);const actual=replay.get(p.issue).actual.map(Number);for(const pool of p.pools){const h=pool.filter(n=>actual.includes(n)).length;if(h<0||h>5)throw err('E_HIT','命中非法');}const m0h=p.m0.filter(n=>actual.includes(n)).length;if(p.M0.hit!==m0h||p.M0.ge3!==(m0h>=3?1:0)||p.M0.ge4!==(m0h>=4?1:0)||p.M0.eq5!==(m0h===5?1:0))throw err('E_M0','M0命中错误 '+p.issue);}
  if(pools!==33181)throw err('E_POOLS','总池数');
  const full17039=d.fullhit.find(x=>x.issue==='17039'),full26128=d.fullhit.find(x=>x.issue==='26128');if(!full17039||!full26128)throw err('E_FULLHIT','全中案例缺失');
  return true;
}
let data=buildData();try{validateAll(data);}catch(e){console.error('VALIDATE FAIL',e.code,e.message);process.exit(1);}
const tests=[];function runTest(id,name,target,field,mutate,expectedCode,probe){const d=structuredClone(data);const before=JSON.stringify(probe?probe(d):null);mutate(d);const after=JSON.stringify(probe?probe(d):null);let caught=false,code=null,msg=null;try{validateAll(d);}catch(e){caught=true;code=e.code;msg=e.message;}tests.push({testId:id,name,targetFile:target,field,before,after,changed:before!==after,expectedCode,actualCode:code,caught,passed:before!==after&&caught&&code===expectedCode,errorMessage:msg});}
runTest('T01','交换两个非空窗口期号','perwindow','issue',d=>{const a=d.perwindow.find(x=>!x.empty),b=d.perwindow.find(x=>!x.empty&&x.issue!==a.issue);const t=a.issue;a.issue=b.issue;b.issue=t;},'E_EMPTY',d=>({v:d.perwindow.filter(x=>x.empty).map(x=>x.issue).join(',')}));
runTest('T02','删除一个合法前沿池','perwindow','pools',d=>{const p=d.perwindow.find(x=>!x.empty);p.pools.pop();},'E_FRONTIER',d=>({n:d.perwindow.find(x=>!x.empty).pools.length}));
runTest('T03','复制池替换另一个池','perwindow','pools',d=>{const p=d.perwindow.find(x=>!x.empty);p.pools[0]=structuredClone(p.pools[1]);},'E_FRONTIER',d=>({v:d.perwindow.find(x=>!x.empty).pools[0].join(',')}));
runTest('T04','加入非原始前沿合法池','perwindow','pools',d=>{const p=d.perwindow.find(x=>!x.empty);p.pools.push([1,2,3,4,5,6,7,8,9]);},'E_FRONTIER',d=>({n:d.perwindow.find(x=>!x.empty).pools.length}));
runTest('T05','M0替换为另一真实同K池','perwindow','m0',d=>{const p=d.perwindow.find(x=>!x.empty);p.m0=p.pools.find(pool=>pool.join(',')!==p.m0.join(','));},'E_M0',d=>({v:d.perwindow.find(x=>!x.empty).m0.join(',')}));
runTest('T06','修改某池K值','perwindow','Kmax',d=>{const p=d.perwindow.find(x=>!x.empty);p.Kmax+=1;},'E_FRONTIER',d=>({v:d.perwindow.find(x=>!x.empty).Kmax}));
runTest('T07','修改某池实际命中','perwindow','N',d=>{const p=d.perwindow.find(x=>!x.empty);p.N[0]++;p.N[1]--;},'E_N',d=>({v:d.perwindow.find(x=>!x.empty).N.join(',')}));
runTest('T08','联动修改N3N4保持总数','perwindow','N',d=>{const p=d.perwindow.find(x=>!x.empty);p.N[3]++;p.N[4]--;},'E_N',d=>({v:d.perwindow.find(x=>!x.empty).N.join(',')}));
runTest('T09','B1分母改其他窗口','perwindow','frontierSize',d=>{const p=d.perwindow.find(x=>!x.empty);p.frontierSize+=1;},'E_FRONTIER',d=>({v:d.perwindow.find(x=>!x.empty).frontierSize}));
runTest('T10','全期均值替换早段点估计','block','pointEstimate',d=>{d.block.early.mean.pointEstimate.R_total=d.block.all.mean.pointEstimate.R_total;},'E_BOOT',d=>({v:d.block.early.mean.pointEstimate.R_total}));
runTest('T11','同步改三层贡献保持恒等','contrib','R_total',d=>{d.contrib.mean.R_total.sum+=1;d.contrib.mean.R_frontier.sum+=1;},'E_CONTRIB',d=>({v:d.contrib.mean.R_total.sum}));
runTest('T12','修改至少中4区块区间','block','ci95',d=>{d.block.all.ge4.R_total.ci95=[0.8,0.9];},'E_BOOT',d=>({v:d.block.all.ge4.R_total.ci95}));
runTest('T13','修改完整中5条件分布','conditional','expected',d=>{d.conditional.all.eq5.expected+=1;},'E_COND',d=>({v:d.conditional.all.eq5.expected}));
runTest('T14','删除17039全中机会','fullhit','length',d=>{d.fullhit=d.fullhit.filter(x=>x.issue!=='17039');},'E_FULLHIT',d=>({n:d.fullhit.length}));
runTest('T15','不可比较窗口null改0','perwindow','B1',d=>{const p=d.perwindow.find(x=>x.empty);p.B1.mean=0;},'E_NULL',d=>({v:d.perwindow.find(x=>x.empty).B1.mean}));
runTest('T16','池直接平均误作窗口等权','segment','R_total',d=>{d.segment.all.mean.R_total=d.segment.all.mean.R_frontier;},'E_CONTRIB',d=>({v:d.segment.all.mean.R_total}));
fs.writeFileSync(path.join(DIR,'R11_injection_tests.json'),JSON.stringify(tests,null,2));
fs.writeFileSync(path.join(DIR,'R11_final_audit.json'),JSON.stringify({normalPassed:true,injectionTests:tests,allPassed:tests.every(t=>t.passed),environment:{node:process.version,platform:process.platform}},null,2));
console.log('normal passed; injections',tests.map(t=>`${t.testId}:${t.passed}`).join(' '));
process.exit(tests.every(t=>t.passed)?0:1);
