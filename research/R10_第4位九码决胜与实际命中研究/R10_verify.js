// R10 独立验收与错误注入
const fs=require('fs');const path=require('path');const crypto=require('crypto');
const DIR=__dirname;const ROOT=path.join(DIR,'..','DLT-V8.1-ChatGPT研究交接版');
function err(code,msg){const e=new Error(msg);e.code=code;return e;}
function sha256(f){return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');}
function load(f){return fs.readFileSync(path.join(DIR,f),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);}
const replay=new Map();for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);replay.set(String(r.issue),r);}
const origElig=fs.readFileSync(path.join(DIR,'..','R09-A.1_分段统计与独立验收最终补正','R09A1_pre_draw_pairs.jsonl'),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);
function buildData(){return{frontier:load('R10_frontier_reproduction.jsonl'),elig:load('R10_pre_draw_eligibility.jsonl'),poolPairs:load('R10_pool_pairs.jsonl'),evaluated:load('R10_evaluated_pairs.jsonl'),perwindow:load('R10_perwindow.jsonl'),main:JSON.parse(fs.readFileSync(path.join(DIR,'R10_main_summary.json'),'utf8')),segment:JSON.parse(fs.readFileSync(path.join(DIR,'R10_segment_summary.json'),'utf8')),block:JSON.parse(fs.readFileSync(path.join(DIR,'R10_block_bootstrap.json'),'utf8')),opportunity:JSON.parse(fs.readFileSync(path.join(DIR,'R10_opportunity_summary.json'),'utf8'))};}
function validateAll(d){
  if(sha256(path.join(ROOT,'data','review_v8','P4_inputs.npz'))!=='620646a5e37bfc1c747021404dc1c0e4fc563a15ad3c9c33f3974c194741e8a8')throw err('E_FP','NPZ指纹');
  if(sha256(path.join(ROOT,'data','review_v8','replay.jsonl'))!=='3c66681dd0f4ad37a6fb090ba9eed58babca55ed0c845b563537ddc3618091db')throw err('E_FP','replay指纹');
  if(d.elig.length!==14997)throw err('E_ELIG','严格对数量');
  for(const p of d.elig){if(!((p.LA===0&&p.LB>0)||(p.LB===0&&p.LA>0)))throw err('E_ELIG','非第4位严格对 '+p.issue);}
  const origE=new Map(origElig.map(p=>[`${p.issue}|${p.role}|${p.numA}|${p.numB}`,p]));
  for(const p of d.elig){const k=`${p.issue}|${p.role}|${p.numA}|${p.numB}`;const o=origE.get(k);if(!o||o.participationA!==p.participationA||o.participationB!==p.participationB||o.posA!==p.posA||o.posB!==p.posB)throw err('E_ELIG','资格与冻结不一致 '+k);}
  if(d.poolPairs.length!==3881)throw err('E_POOL','池对数量');
  const seen=new Set();
  const frontierMap=new Map(d.frontier.map(f=>[f.issue,f.frontier]));
  for(const p of d.poolPairs){const k=p.issue+'|'+p.poolCenter4.join(',')+'|'+p.poolOther.join(',');if(seen.has(k))throw err('E_DUP','重复池对');seen.add(k);if(p.poolCenter4.length!==9||new Set(p.poolCenter4).size!==9||p.poolOther.length!==9||new Set(p.poolOther).size!==9)throw err('E_POOL9','九码非法');const shared=p.poolCenter4.filter(n=>p.poolOther.includes(n));if(shared.length!==8)throw err('E_SHARE','共享不是8');const diff=p.poolCenter4.filter(n=>!p.poolOther.includes(n)).concat(p.poolOther.filter(n=>!p.poolCenter4.includes(n))).sort((a,b)=>a-b);if(diff.length!==2||!diff.includes(p.center4Number)||!diff.includes(p.otherNumber))throw err('E_DIFF','差异号码错误 '+k);const fr=frontierMap.get(p.issue);if(!fr||!fr.some(f=>f.join(',')===p.poolCenter4.join(','))||!fr.some(f=>f.join(',')===p.poolOther.join(',')))throw err('E_FRONTIER','不在前沿 '+k);}
  for(const f of d.frontier){if(f.m0.length!==9||new Set(f.m0).size!==9)throw err('E_M0','M0非法');}
  for(const p of d.evaluated){const actual=replay.get(p.issue).actual.map(Number);const Ya=actual.includes(p.center4Number)?1:0,Yb=actual.includes(p.otherNumber)?1:0;const Q=p.common8.filter(n=>actual.includes(n)).length;if(p.Ya!==Ya||p.Yb!==Yb||p.Q!==Q||p.Yc!==Q+Ya||p.Yo!==Q+Yb||p.Dmean!==Ya-Yb||p.D3!==(Q===2?Ya-Yb:0)||p.D4!==(Q===3?Ya-Yb:0)||p.D5!==(Q===4?Ya-Yb:0))throw err('E_HIT','恒等式失败 '+p.issue);}
  if(d.perwindow.length!==1490)throw err('E_WIN','逐期数量');
  if(new Set(d.perwindow.map(p=>p.issue)).size!==1490)throw err('E_WIN','期号重复');
  const emptyIssues=d.perwindow.filter(p=>p.empty).map(p=>p.issue);
  if(JSON.stringify(emptyIssues)!==JSON.stringify(['21046','22043','25002','26147']))throw err('E_EMPTY','空窗期号错误');
  const byIssue=new Map();for(const p of d.evaluated){if(!byIssue.has(p.issue))byIssue.set(p.issue,[]);byIssue.get(p.issue).push(p);}
  for(const w of d.perwindow){if(w.empty){if(w.Dmean!==null)throw err('E_NULL','空窗null');continue;}const recs=byIssue.get(w.issue)||[];if(recs.length){const dm=recs.reduce((s,p)=>s+p.Dmean,0)/recs.length;if(Math.abs(w.Dmean-dm)>1e-12)throw err('E_WINSCORE','窗口Dmean不一致');}else if(w.Dmean!==null)throw err('E_NULL','不可比较null');}
  const dmByIssue=new Map();for(const p of d.evaluated){if(!dmByIssue.has(p.issue))dmByIssue.set(p.issue,[]);dmByIssue.get(p.issue).push(p.Dmean);}
  const meanAll=[...dmByIssue.values()].map(a=>a.reduce((s,x)=>s+x,0)/a.length);const ptAll=meanAll.length?meanAll.reduce((s,x)=>s+x,0)/meanAll.length:null;
  if(d.block.all.Dmean.pointEstimate!==null&&Math.abs(d.block.all.Dmean.pointEstimate-ptAll)>1e-12)throw err('E_BOOT','block all pointEstimate');
  const early=[...dmByIssue.entries()].filter(([issue])=>Number(issue)>=17001&&Number(issue)<=21150).map(([,a])=>a.reduce((s,x)=>s+x,0)/a.length);const ptEarly=early.length?early.reduce((s,x)=>s+x,0)/early.length:null;
  if(d.block.early.Dmean.pointEstimate!==null&&Math.abs(d.block.early.Dmean.pointEstimate-ptEarly)>1e-12)throw err('E_BOOT','block early pointEstimate');
  function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
  function bootDmean(domain){const rng=mulberry32(20261227);const vals=[],eff=[];let failed=0;const n=domain.length,bl=Math.min(33,n);for(let b=0;b<10000;b++){const sample=[];while(sample.length<n){const st=Math.floor(rng()*(n-bl+1));for(let i=0;i<bl&&sample.length<n;i++)sample.push(domain[st+i]);}const v=sample.map(i=>d.perwindow[i].Dmean).filter(x=>x!==null);eff.push(v.length);if(v.length)vals.push(v.reduce((s,x)=>s+x,0)/v.length);else{vals.push(null);failed++;}}const vv=vals.filter(x=>x!==null).sort((a,b)=>a-b);const domVals=domain.map(i=>d.perwindow[i].Dmean).filter(x=>x!==null);return{pointEstimate:domVals.length?domVals.reduce((s,x)=>s+x,0)/domVals.length:null,bootstrapMean:vv.length?vv.reduce((s,x)=>s+x,0)/vv.length:null,ci95:vv.length?[vv[Math.floor(0.025*vv.length)],vv[Math.floor(0.975*vv.length)]]:null,effectiveB:vv.length,failed,effMin:eff.length?Math.min(...eff):null,effMax:eff.length?Math.max(...eff):null,effMean:eff.length?eff.reduce((s,x)=>s+x,0)/eff.length:null};}
  const allIdx=d.perwindow.map((_,i)=>i),earlyIdx=d.perwindow.map((w,i)=>w.segment==='early'?i:-1).filter(i=>i>=0),lateIdx=d.perwindow.map((w,i)=>w.segment==='late'?i:-1).filter(i=>i>=0);
  for(const [seg,dom] of [['all',allIdx],['early',earlyIdx],['late',lateIdx]]){const b=d.block[seg].Dmean,r=bootDmean(dom);if(Math.abs(b.pointEstimate-r.pointEstimate)>1e-12||JSON.stringify(b.ci95)!==JSON.stringify(r.ci95)||b.effMin!==r.effMin||b.effMax!==r.effMax||Math.abs(b.effMean-r.effMean)>1e-9||b.failed!==r.failed||b.effectiveB!==r.effectiveB)throw err('E_BOOT','block '+seg+' Dmean 不一致');}
  return true;
}
let data=buildData();try{validateAll(data);}catch(e){console.error('VALIDATE FAIL',e.code,e.message);process.exit(1);}
const tests=[];function runTest(id,name,target,field,mutate,expectedCode,probe){const d=structuredClone(data);const before=JSON.stringify(probe?probe(d):null);mutate(d);const after=JSON.stringify(probe?probe(d):null);let caught=false,code=null,msg=null;try{validateAll(d);}catch(e){caught=true;code=e.code;msg=e.message;}tests.push({testId:id,name,targetFile:target,field,before,after,changed:before!==after,expectedCode,actualCode:code,caught,passed:before!==after&&caught&&code===expectedCode,errorMessage:msg});}
runTest('T01','交换两个历史期号','perwindow','issue',d=>{const e=d.perwindow.filter(x=>x.empty);const t=e[0].issue;e[0].issue=e[1].issue;e[1].issue=t;},'E_EMPTY',d=>({v:d.perwindow.filter(x=>x.empty).map(x=>x.issue).join(',')}));
runTest('T02','九码池制造重复号码','poolPairs','poolCenter4',d=>{const p=d.poolPairs[0];p.poolCenter4=[...p.poolCenter4];p.poolCenter4[0]=p.poolCenter4[1];},'E_POOL9',d=>({v:d.poolPairs[0].poolCenter4.join(',')}));
runTest('T03','替换为非原始前沿池','poolPairs','poolCenter4',d=>{const p=d.poolPairs[0];p.poolCenter4=[...p.poolCenter4];p.poolCenter4[8]=p.poolCenter4[8]===35?1:35;},'E_DIFF',d=>({v:d.poolPairs[0].poolCenter4.join(',')}));
runTest('T04','单号码替换改两号码','poolPairs','poolOther',d=>{const p=d.poolPairs[0];p.poolOther=[...p.poolOther];p.poolOther[7]=p.poolOther[7]===34?2:34;},'E_DIFF',d=>({v:d.poolPairs[0].poolOther.join(',')}));
runTest('T05','修改冻结角色与参与资格','elig','role',d=>{const p=d.elig[0];p.role=p.role===0?23:0;},'E_ELIG',d=>({v:d.elig[0].role}));
runTest('T06','同增双方参与次数','elig','participationA',d=>{const p=d.elig[0];p.participationA+=1;p.participationB+=1;},'E_ELIG',d=>({v:d.elig[0].participationA}));
runTest('T07','调换第4位与其他位置方向','evaluated','center4Number',d=>{const p=d.evaluated.find(x=>x.Ya!==x.Yb);const t=p.center4Number;p.center4Number=p.otherNumber;p.otherNumber=t;const t2=p.Ya;p.Ya=p.Yb;p.Yb=t2;},'E_HIT',d=>({v:d.evaluated.find(x=>x.Ya!==x.Yb).center4Number}));
runTest('T08','复制池对替换另一条','poolPairs','key',d=>{d.poolPairs[0]=structuredClone(d.poolPairs[1]);},'E_DUP',d=>({v:d.poolPairs[0].issue+'|'+d.poolPairs[0].poolCenter4.join(',')}));
runTest('T09','修改实际开奖命中标签','evaluated','Ya',d=>{const p=d.evaluated[0];p.Ya=p.Ya?0:1;},'E_HIT',d=>({v:d.evaluated[0].Ya}));
runTest('T10','改变共同8码命中Q','evaluated','Q',d=>{d.evaluated[0].Q+=1;},'E_HIT',d=>({v:d.evaluated[0].Q}));
runTest('T11','修改D4并同步汇总表面自洽','evaluated','D4',d=>{d.evaluated[0].D4=1;},'E_HIT',d=>({v:d.evaluated[0].D4}));
runTest('T12','不可比较窗口null改0','perwindow','Dmean',d=>{const p=d.perwindow.find(x=>x.empty);p.Dmean=0;},'E_NULL',d=>({v:d.perwindow.find(x=>x.empty).Dmean}));
runTest('T13','全期均值替换早段点估计','block','pointEstimate',d=>{d.block.early.Dmean.pointEstimate=d.block.all.Dmean.pointEstimate;},'E_BOOT',d=>({v:d.block.early.Dmean.pointEstimate}));
runTest('T14','有效重采样分母改原时间轴','block','effMean',d=>{d.block.all.Dmean.effMean=1490;},'E_BOOT',d=>({v:d.block.all.Dmean.effMean}));
runTest('T15','修改置信区间','block','ci95',d=>{d.block.all.Dmean.ci95=[0.8,0.9];},'E_BOOT',d=>({v:d.block.all.Dmean.ci95}));
runTest('T16','修改M0九码池但保持K不变','frontier','m0',d=>{const f=d.frontier[0];f.m0=[...f.m0];const x=f.m0.find(n=>!f.m0.includes(n===1?2:1));f.m0[f.m0.indexOf(f.m0.find(n=>n===1))]=f.m0.find(n=>n===1)?2:1;},'E_M0',d=>({v:d.frontier[0].m0.join(',')}));
fs.writeFileSync(path.join(DIR,'R10_injection_tests.json'),JSON.stringify(tests,null,2));
fs.writeFileSync(path.join(DIR,'R10_final_audit.json'),JSON.stringify({normalPassed:true,injectionTests:tests,allPassed:tests.every(t=>t.passed),environment:{node:process.version,platform:process.platform}},null,2));
console.log('normal passed; injections',tests.map(t=>`${t.testId}:${t.passed}`).join(' '));
process.exit(tests.every(t=>t.passed)?0:1);
