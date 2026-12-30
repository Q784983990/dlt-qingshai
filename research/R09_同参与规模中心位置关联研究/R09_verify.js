// R09 自动验收与错误注入测试
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');
const R08 = path.join(DIR, '..', 'R08_同角色号码参与规模关联研究');

function err(code, msg){ const e=new Error(msg); e.code=code; return e; }
const ACT=[[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
const BAND=['热','偏上','均','偏下','冷'];
function roleName(z){const o=Math.floor(z/5),n=z%5;return `${o}${n} ${BAND[o]}→${BAND[n]}`;}
function actionOf(z){return ACT[Math.floor(z/5)][z%5];}
function L(pos){return Math.abs(pos-4);}

function parseNpy(file){
  const buf=fs.readFileSync(path.join(NPY_DIR,file));
  const major=buf[6];let hl,off;
  if(major===1){hl=buf.readUInt16LE(8);off=10;}else if(major===2){hl=buf.readUInt32LE(8);off=12;}else if(major===3){hl=Number(buf.readBigUInt64LE(8));off=16;}else throw new Error('npy');
  const hs=buf.toString('utf8',off,off+hl).replace(/[\s\0]/g,'');
  const descr=/'descr':\s*'([^']+)'/.exec(hs)[1];
  const shape=JSON.parse('['+/'shape':\s*\(([^)]*)\)/.exec(hs)[1].split(',').filter(x=>x!=='').map(Number).join(',')+']');
  return {descr,shape,data:buf.subarray(off+hl)};
}
function typed(d,data){
  if(d==='|u1')return new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
  if(d==='|i1')return new Int8Array(data.buffer,data.byteOffset,data.byteLength);
  if(d==='<i2')return new Int16Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/2));
  if(d==='<i4')return new Int32Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/4));
  if(d==='<i8')return new BigInt64Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/8));
  if(d==='<f8')return new Float64Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/8));
  throw new Error('descr');
}
function decU5(data,n){const out=[];for(let i=0;i<n;i++){const s=data.subarray(i*20,i*20+20);let str='';for(let j=0;j<20;j+=4){const cp=s.readUInt32LE(j);if(cp===0)continue;str+=String.fromCodePoint(cp);}out.push(str);}return out;}
const npy={};
for(const k of ['issue','ptr','nums','role','pos','band','structure','path']){const p=parseNpy(k+'.npy');npy[k]=k==='issue'?decU5(p.data,p.shape[0]):typed(p.descr,p.data);}

const replay=new Map();
for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);replay.set(String(r.issue),r);}

const windows=[];
for(let i=0;i<npy.issue.length;i++){
  const a=npy.ptr[i],b=npy.ptr[i+1];const rows=[];
  for(let r=a;r<b;r++)rows.push({nums:Array.from(npy.nums.subarray(r*5,r*5+5)),role:Array.from(npy.role.subarray(r*5,r*5+5))});
  windows.push({issue:npy.issue[i],structure:npy.structure[i],path:Array.from(npy.path.subarray(i*5,i*5+5)),pos:Array.from(npy.pos.subarray(i*35,i*35+35)),band:Array.from(npy.band.subarray(i*35,i*35+35)),rows});
}

// 独立重建 A 与对
const expectedDetails=new Map();
let totalSlots=0;
for(const w of windows){
  if(w.rows.length===0)continue;
  const roleNum=new Map();
  for(const row of w.rows)for(let c=0;c<5;c++){const z=row.role[c],n=row.nums[c];if(!roleNum.has(z))roleNum.set(z,new Map());const m=roleNum.get(z);m.set(n,(m.get(n)||0)+1);totalSlots++;}
  for(const [z,m] of roleNum){for(const [num,count] of m){expectedDetails.set(`${w.issue}|${z}|${num}`,{issue:w.issue,role:z,num,participation:count,pos:w.pos[num-1],band:w.band[num-1],L:L(w.pos[num-1])});}}
}

function buildData(){
  const details=[];
  for(const line of fs.readFileSync(path.join(DIR,'R09_number_position_details.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;details.push(JSON.parse(line));}
  const pairs=[];
  for(const line of fs.readFileSync(path.join(DIR,'R09_equal_participation_pairs.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;pairs.push(JSON.parse(line));}
  const perwindow=[];
  for(const line of fs.readFileSync(path.join(DIR,'R09_perwindow.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;perwindow.push(JSON.parse(line));}
  return {details,pairs,perwindow};
}

function validateAll(data){
  const {details,pairs,perwindow}=data;
  if(totalSlots!==6090975)throw err('E_SLOTS','总槽位错误');
  if(details.length!==27475)throw err('E_DETAILS','明细数量错误');
  const detailMap=new Map(details.map(d=>[`${d.issue}|${d.role}|${d.num}`,d]));
  for(const [k,e] of expectedDetails){
    const d=detailMap.get(k);
    if(!d||d.participation!==e.participation||d.pos!==e.pos||d.band!==e.band||d.L!==e.L)throw err('E_DETAIL_RECON','明细与重建不一致 '+k);
  }
  if(pairs.length!==46925)throw err('E_PAIRS','号码对数量错误');
  const seen=new Set();
  for(const p of pairs){
    if(p.numA>=p.numB)throw err('E_PAIR_ORDER','号码对顺序错误');
    if(p.numA<1||p.numB>35||p.numA===p.numB)throw err('E_PAIR_NUM','号码非法');
    if(p.participationA!==p.participationB)throw err('E_PAIR_EQ','参与次数不同');
    if(p.LA!==L(p.posA)||p.LB!==L(p.posB))throw err('E_PAIR_L','中心距离错误');
    if(p.LA===p.LB&&p.centerDiff!==false)throw err('E_PAIR_CDIFF','中心距离分类错误');
    if(p.LA!==p.LB&&p.centerDiff!==true)throw err('E_PAIR_CSAME','中心距离分类错误');
    if(p.posA<1||p.posA>7||p.posB<1||p.posB>7)throw err('E_PAIR_POS','位置非法');
    const key=`${p.issue}|${p.role}|${p.numA}|${p.numB}`;
    if(seen.has(key))throw err('E_PAIR_DUP','重复号码对 '+key);
    seen.add(key);
  }
  if(perwindow.length!==1490)throw err('E_WIN','逐期数量错误');
  const expectedIssues=windows.map(w=>w.issue);
  if(perwindow.map(p=>p.issue).join(',')!==expectedIssues.join(','))throw err('E_WIN_ORDER','逐期期号顺序错误');
  const empty=perwindow.filter(p=>p.empty).map(p=>p.issue);
  if(JSON.stringify(empty)!==JSON.stringify(['21046','22043','25002','26147']))throw err('E_EMPTY','空窗错误');
  for(const p of perwindow){
    if(p.empty){if(p.D_t!==null)throw err('E_NULL','空窗D_t应为null');continue;}
    if(p.comparable===false&&p.D_t!==null)throw err('E_NULL','不可比较窗口D_t应为null');
    if(p.comparable===true&&(p.D_t===null||p.D_t<-1||p.D_t>1))throw err('E_D_RANGE','D_t范围错误');
  }
  return true;
}

let data=buildData();
try{validateAll(data);}catch(e){console.error('VALIDATE FAIL',e.code,e.message);process.exit(1);}

const tests=[];
function runTest(name,mutate,expectedCode,probe){
  const d=structuredClone(data);
  let before=JSON.stringify(probe?probe(d):null);
  mutate(d);
  let after=JSON.stringify(probe?probe(d):null);
  let caught=false,code=null,msg=null;
  try{validateAll(d);}catch(e){caught=true;code=e.code;msg=e.message;}
  tests.push({name,changed:before!==after,expectedCode,actualCode:code,caught,passed:before!==after&&caught&&code===expectedCode,error:msg});
}
runTest('T1 交换同一组合两个角色',d=>{const x=d.details[0];x.role=x.role===0?5:0;},'E_DETAIL_RECON',d=>({v:d.details[0].role}));
runTest('T2 交换两个历史期号',d=>{const t=d.perwindow[0].issue;d.perwindow[0].issue=d.perwindow[1].issue;d.perwindow[1].issue=t;},'E_WIN_ORDER',d=>({v:d.perwindow[0].issue}));
runTest('T3 修改参与次数',d=>{d.details[0].participation+=1;},'E_DETAIL_RECON',d=>({v:d.details[0].participation}));
runTest('T4 修改档内位置',d=>{d.details[0].pos=d.details[0].pos===1?2:1;},'E_DETAIL_RECON',d=>({v:d.details[0].pos}));
runTest('T5 颠倒内外方向',d=>{const p=d.pairs.find(x=>x.centerDiff);const t=p.posA;p.posA=p.posB;p.posB=t;},'E_PAIR_L',d=>({v:d.pairs.find(x=>x.centerDiff).posA}));
runTest('T6 删除有效号码对',d=>{d.pairs.pop();},'E_PAIRS',d=>({n:d.pairs.length}));
runTest('T7 重复号码对',d=>{d.pairs.pop();d.pairs.push(structuredClone(d.pairs[0]));},'E_PAIR_DUP',d=>({k:d.pairs[0].issue+'|'+d.pairs[0].role+'|'+d.pairs[0].numA+'|'+d.pairs[0].numB,last:d.pairs[d.pairs.length-1].numA}));
runTest('T8 不可比较窗口null改0',d=>{const p=d.perwindow.find(x=>x.empty);p.D_t=0;},'E_NULL',d=>({v:d.perwindow.find(x=>x.empty).D_t}));
runTest('T9 改变配对实际命中结果',d=>{const p=d.pairs.find(x=>x.centerDiff);p.centerDiff=false;},'E_PAIR_CSAME',d=>({n:d.pairs.filter(x=>x.centerDiff).length}));
runTest('T10 同参与改不同参与',d=>{d.pairs[0].participationB+=1;},'E_PAIR_EQ',d=>({v:d.pairs[0].participationB}));

fs.writeFileSync(path.join(DIR,'R09_injection_tests.json'),JSON.stringify(tests,null,2));
const finalAudit={normalPassed:true,injectionTests:tests,allPassed:tests.every(t=>t.passed),environment:{node:process.version,platform:process.platform},checks:{slots:totalSlots,details:data.details.length,pairs:data.pairs.length,perwindow:data.perwindow.length}};
fs.writeFileSync(path.join(DIR,'R09_final_audit.json'),JSON.stringify(finalAudit,null,2));
console.log('normal passed; injections',tests.map(t=>`${t.name}:${t.passed}`).join(' '));
process.exit(tests.every(t=>t.passed)?0:1);
