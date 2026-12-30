// R09-A 独立验收入口与错误注入测试
const fs=require('fs');const path=require('path');const crypto=require('crypto');
const DIR=__dirname;const ROOT=path.join(DIR,'..','DLT-V8.1-ChatGPT研究交接版');const NPY_DIR=path.join(DIR,'..','名额诊断_首轮','npy');
function err(code,msg){const e=new Error(msg);e.code=code;return e;}
const ACT=[[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
const BAND=['热','偏上','均','偏下','冷'];
function roleName(z){const o=Math.floor(z/5),n=z%5;return `${String(z).padStart(2,'0')} ${BAND[o]}→${BAND[n]}`;}
function actionOf(z){return ACT[Math.floor(z/5)][z%5];}
function L(pos){return Math.abs(pos-4);}
function sha256(f){return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');}

function parseNpy(file){const buf=fs.readFileSync(path.join(NPY_DIR,file));const major=buf[6];let hl,off;if(major===1){hl=buf.readUInt16LE(8);off=10;}else if(major===2){hl=buf.readUInt32LE(8);off=12;}else if(major===3){hl=Number(buf.readBigUInt64LE(8));off=16;}const hs=buf.toString('utf8',off,off+hl).replace(/[\s\0]/g,'');const descr=/'descr':\s*'([^']+)'/.exec(hs)[1];const shape=JSON.parse('['+/'shape':\s*\(([^)]*)\)/.exec(hs)[1].split(',').filter(x=>x!=='').map(Number).join(',')+']');return {descr,shape,data:buf.subarray(off+hl)};}
function typed(d,data){if(d==='|u1')return new Uint8Array(data.buffer,data.byteOffset,data.byteLength);if(d==='|i1')return new Int8Array(data.buffer,data.byteOffset,data.byteLength);if(d==='<i2')return new Int16Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/2));if(d==='<i4')return new Int32Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/4));if(d==='<i8')return new BigInt64Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/8));if(d==='<f8')return new Float64Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/8));throw new Error('descr');}
function decU5(data,n){const out=[];for(let i=0;i<n;i++){const s=data.subarray(i*20,i*20+20);let str='';for(let j=0;j<20;j+=4){const cp=s.readUInt32LE(j);if(cp===0)continue;str+=String.fromCodePoint(cp);}out.push(str);}return out;}
const npy={};for(const k of ['issue','ptr','nums','role','pos','band','structure','path']){const p=parseNpy(k+'.npy');npy[k]=k==='issue'?decU5(p.data,p.shape[0]):typed(p.descr,p.data);}

const replay=new Map();for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);replay.set(String(r.issue),r);}
const windows=[];for(let i=0;i<npy.issue.length;i++){const a=npy.ptr[i],b=npy.ptr[i+1];const rows=[];for(let r=a;r<b;r++)rows.push({nums:Array.from(npy.nums.subarray(r*5,r*5+5)),role:Array.from(npy.role.subarray(r*5,r*5+5))});windows.push({issue:npy.issue[i],structure:npy.structure[i],path:Array.from(npy.path.subarray(i*5,i*5+5)),pos:Array.from(npy.pos.subarray(i*35,i*35+35)),band:Array.from(npy.band.subarray(i*35,i*35+35)),rows});}

const expectedDetail=new Map();for(const w of windows){if(!w.rows.length)continue;const rm=new Map();for(const row of w.rows)for(let c=0;c<5;c++){const z=row.role[c],n=row.nums[c];if(!rm.has(z))rm.set(z,new Map());const m=rm.get(z);m.set(n,(m.get(n)||0)+1);}for(const [z,m] of rm)for(const [num,count] of m)expectedDetail.set(`${w.issue}|${z}|${num}`,{issue:w.issue,role:z,num,participation:count,pos:w.pos[num-1],band:w.band[num-1],L:L(w.pos[num-1])});}
const expectedClass=new Map();for(const w of windows){if(!w.rows.length)continue;const rm=new Map();for(const row of w.rows)for(let c=0;c<5;c++){const z=row.role[c],n=row.nums[c];if(!rm.has(z))rm.set(z,new Map());const m=rm.get(z);m.set(n,(m.get(n)||0)+1);}for(const [z,m] of rm){const K=m.size,distinct=new Set(m.values()).size;let cls=K===1?'D0':distinct===1?'D1':distinct===K?'D3':'D2';expectedClass.set(`${w.issue}|${z}`,cls);}}

function loadJsonl(f){return fs.readFileSync(path.join(DIR,f),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);}
function buildData(){return {details:loadJsonl('R09A_number_position_details.jsonl'),prePairs:loadJsonl('R09A_pre_draw_pairs.jsonl'),evaluated:loadJsonl('R09A_evaluated_pairs.jsonl'),rolePerwindow:loadJsonl('R09A_role_perwindow.jsonl'),perwindow:loadJsonl('R09A_perwindow.jsonl'),case17001:JSON.parse(fs.readFileSync(path.join(DIR,'R09A_case_17001.json'),'utf8')),block:JSON.parse(fs.readFileSync(path.join(DIR,'R09A_block_bootstrap.json'),'utf8')),pairSummary:JSON.parse(fs.readFileSync(path.join(DIR,'R09A_pair_summary.json'),'utf8'))};}

function validateAll(data){
  if(sha256(path.join(ROOT,'data','review_v8','P4_inputs.npz'))!=='620646a5e37bfc1c747021404dc1c0e4fc563a15ad3c9c33f3974c194741e8a8')throw err('E_FP','NPZ指纹错误');
  if(sha256(path.join(ROOT,'data','review_v8','replay.jsonl'))!=='3c66681dd0f4ad37a6fb090ba9eed58babca55ed0c845b563537ddc3618091db')throw err('E_FP','replay指纹错误');
  if(data.details.length!==27475)throw err('E_DETAIL','明细数量错误');
  for(const d of data.details){const e=expectedDetail.get(`${d.issue}|${d.role}|${d.num}`);if(!e||d.participation!==e.participation||d.pos!==e.pos||d.band!==e.band||d.L!==e.L)throw err('E_DETAIL','明细不一致 '+d.issue+'|'+d.role+'|'+d.num);if(d.roleName!==roleName(d.role))throw err('E_ROLE_NAME','角色名错误');}
  if(data.prePairs.length!==46925)throw err('E_PAIRS','号码对数量错误');
  const seen=new Set();
  for(const p of data.prePairs){
    if(p.numA>=p.numB||p.numA<1||p.numB>35)throw err('E_PAIR_NUM','号码对非法');
    if(p.roleName!==roleName(p.role))throw err('E_ROLE_NAME','角色名错误');
    if(p.participationA!==p.participationB)throw err('E_PAIR_EQ','参与次数不同');
    if(p.LA!==L(p.posA)||p.LB!==L(p.posB))throw err('E_PAIR_L','中心距离错误');
    const edA=expectedDetail.get(`${p.issue}|${p.role}|${p.numA}`), edB=expectedDetail.get(`${p.issue}|${p.role}|${p.numB}`);
    if(!edA||!edB||p.participationA!==edA.participation||p.participationB!==edB.participation)throw err('E_PART','参与次数与冻结不一致 '+p.issue+'|'+p.role);
    if(p.centerDiff!==(p.LA!==p.LB))throw err('E_PAIR_CDIFF','中心距离分类错误');
    const k=`${p.issue}|${p.role}|${p.numA}|${p.numB}`;if(seen.has(k))throw err('E_PAIR_DUP','重复对 '+k);seen.add(k);
    if(p.sourceClass!==expectedClass.get(`${p.issue}|${p.role}`))throw err('E_SOURCE','来源类别错误 '+p.issue+'|'+p.role);
  }
  if(data.evaluated.length!==46925)throw err('E_EVAL','评价对数量错误');
  for(const p of data.evaluated){
    if(p.LA!==L(p.posA)||p.LB!==L(p.posB))throw err('E_PAIR_L','评价对中心距离错误');
    if(p.centerDiff){const inner=p.LA<p.LB?p.numA:p.numB,outer=p.LA<p.LB?p.numB:p.numA;if(p.inner!==inner||p.outer!==outer)throw err('E_INNER','内外方向错误');const actual=replay.get(p.issue).actual.map(Number);const yi=actual.includes(p.inner)?1:0,yo=actual.includes(p.outer)?1:0;if(p.Yinner!==yi||p.Youter!==yo||p.score!==yi-yo)throw err('E_HIT','命中不一致');}
    else if(p.inner!==null||p.score!==null)throw err('E_NULL','同距离对应为null');
  }
  if(data.perwindow.length!==1490)throw err('E_WIN','逐期数量错误');
  if(data.perwindow.map(p=>p.issue).join(',')!==windows.map(w=>w.issue).join(','))throw err('E_WIN_ORDER','期号顺序错误');
  const rpMap=new Map();for(const r of data.rolePerwindow){const k=r.issue+'|'+r.role;if(rpMap.has(k))throw err('E_ROLE_DUP','角色重复');rpMap.set(k,r);}
  for(const p of data.perwindow){
    if(p.empty){if(p.correctedRoleEqualD!==null)throw err('E_NULL','空窗D_t应为null');continue;}
    if(!p.comparable){if(p.correctedRoleEqualD!==null)throw err('E_NULL','不可比较D_t应为null');continue;}
    const roles=p.roleDetails;let sum=0;for(const r of roles){const rr=rpMap.get(p.issue+'|'+r.role);if(!rr||rr.roleMeanD!==r.roleMeanD||rr.scoreSum!==r.scoreSum||rr.validPairCount!==r.validPairCount)throw err('E_ROLE_DETAIL','角色明细不一致');sum+=r.roleMeanD;}
    const d=sum/roles.length;if(Math.abs(p.correctedRoleEqualD-d)>1e-12)throw err('E_WIN_SCORE','窗口得分不一致 '+p.issue);
    if(Math.abs(p.oldPairWeightedD-p.roleDetails.reduce((s,r)=>s+r.scoreSum,0)/p.roleDetails.reduce((s,r)=>s+r.validPairCount,0))>1e-12)throw err('E_WIN_OLD','旧得分不一致 '+p.issue);
  }
  if(Math.abs(data.block.all.metrics.main.pointEstimate-data.pairSummary.main.meanD)>1e-12)throw err('E_BOOT','pointEstimate与历史点估计不一致');
  if(Math.abs(data.block.all.metrics.main.pointEstimate-data.block.all.metrics.main.bootstrapMean)<1e-12)throw err('E_BOOT','pointEstimate与bootstrapMean不应相同');
  return true;
}

let data=buildData();try{validateAll(data);}catch(e){console.error('VALIDATE FAIL',e.code,e.message);process.exit(1);}
const tests=[];
function runTest(name,mutate,expectedCode,probe){const d=structuredClone(data);const before=JSON.stringify(probe?probe(d):null);mutate(d);const after=JSON.stringify(probe?probe(d):null);let caught=false,code=null,msg=null;try{validateAll(d);}catch(e){caught=true;code=e.code;msg=e.message;}tests.push({name,changed:before!==after,expectedCode,actualCode:code,caught,passed:before!==after&&caught&&code===expectedCode,error:msg});}
runTest('T01 交换同一组合两角色',d=>{const x=d.details[0];x.role=x.role===0?5:0;},'E_DETAIL',d=>({v:d.details[0].role}));
runTest('T02 交换两个历史期号',d=>{const t=d.perwindow[0].issue;d.perwindow[0].issue=d.perwindow[1].issue;d.perwindow[1].issue=t;},'E_WIN_ORDER',d=>({v:d.perwindow[0].issue}));
runTest('T03 修改参与次数',d=>{d.details[0].participation+=1;},'E_DETAIL',d=>({v:d.details[0].participation}));
runTest('T04 交换同档两号码位置',d=>{d.details[0].pos=d.details[0].pos===1?2:1;},'E_DETAIL',d=>({v:d.details[0].pos}));
runTest('T05 颠倒内外方向且表面自洽',d=>{const p=d.evaluated.find(x=>x.centerDiff);const t=p.inner;p.inner=p.outer;p.outer=t;const t2=p.LA;p.LA=p.LB;p.LB=t2;},'E_PAIR_L',d=>({v:d.evaluated.find(x=>x.centerDiff).inner}));
runTest('T06 删除有效号码对',d=>{d.prePairs.pop();},'E_PAIRS',d=>({n:d.prePairs.length}));
runTest('T07 复制号码对替换另一条',d=>{d.prePairs[0]=structuredClone(d.prePairs[1]);},'E_PAIR_DUP',d=>({k:d.prePairs[0].issue+'|'+d.prePairs[0].role+'|'+d.prePairs[0].numA+'|'+d.prePairs[0].numB}));
runTest('T08 不可比较null改0',d=>{const p=d.perwindow.find(x=>x.empty);p.correctedRoleEqualD=0;},'E_NULL',d=>({v:d.perwindow.find(x=>x.empty).correctedRoleEqualD}));
runTest('T09 改变Yinner实际命中',d=>{const p=d.evaluated.find(x=>x.centerDiff);p.Yinner=p.Yinner?0:1;},'E_HIT',d=>({v:d.evaluated.find(x=>x.centerDiff).Yinner}));
runTest('T10 同增两方参与次数',d=>{d.prePairs[0].participationA+=1;d.prePairs[0].participationB+=1;},'E_PART',d=>({v:d.prePairs[0].participationA}));
runTest('T11 修改正式角色编码',d=>{d.prePairs[0].role=23;},'E_ROLE_NAME',d=>({v:d.prePairs[0].role}));
runTest('T12 D1来源改D2',d=>{const p=d.prePairs.find(x=>x.sourceClass==='D1');p.sourceClass='D2';},'E_SOURCE',d=>({v:d.prePairs.filter(x=>x.sourceClass==='D1').length}));
runTest('T13 17001窗口得分改0.91',d=>{const p=d.perwindow.find(x=>x.issue==='17001');p.correctedRoleEqualD=0.91;},'E_WIN_SCORE',d=>({v:d.perwindow.find(x=>x.issue==='17001').correctedRoleEqualD}));
runTest('T14 用旧加权分替换等权分',d=>{const p=d.perwindow.find(x=>x.issue==='17001');p.correctedRoleEqualD=p.oldPairWeightedD;},'E_WIN_SCORE',d=>({v:d.perwindow.find(x=>x.issue==='17001').correctedRoleEqualD}));
runTest('T15 pointEstimate替换为bootstrapMean',d=>{d.block.all.metrics.main.pointEstimate=d.block.all.metrics.main.bootstrapMean;},'E_BOOT',d=>({v:d.block.all.metrics.main.pointEstimate}));
fs.writeFileSync(path.join(DIR,'R09A_injection_tests.json'),JSON.stringify(tests,null,2));
const finalAudit={normalPassed:true,injectionTests:tests,allPassed:tests.every(t=>t.passed),environment:{node:process.version,platform:process.platform},fingerprints:{npz:'620646a5e37bfc1c747021404dc1c0e4fc563a15ad3c9c33f3974c194741e8a8',replay:'3c66681dd0f4ad37a6fb090ba9eed58babca55ed0c845b563537ddc3618091db'}};
fs.writeFileSync(path.join(DIR,'R09A_final_audit.json'),JSON.stringify(finalAudit,null,2));
console.log('normal passed; injections',tests.map(t=>`${t.name}:${t.passed}`).join(' '));
process.exit(tests.every(t=>t.passed)?0:1);
