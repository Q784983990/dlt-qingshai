// R08 同角色号码参与规模与实际开奖关联研究
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');

function fail(msg) { console.error('FAIL-FAST:', msg); process.exit(1); }
const ACT = [[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
const BAND = ['热','偏上','均','偏下','冷'];
const ACTNAME = ['','保持','变档','进档','退档','跨档'];
function roleName(z) { const o = Math.floor(z/5), n = z%5; return `${o}${n} ${BAND[o]}→${BAND[n]}`; }
function actionOf(z) { return ACT[Math.floor(z/5)][z%5]; }

// ---------- NPY ----------
function parseNpy(file) {
  const buf = fs.readFileSync(path.join(NPY_DIR, file));
  if (buf.toString('latin1',0,6) !== '\x93NUMPY') throw new Error('bad magic '+file);
  const major = buf[6]; let hl, off;
  if (major===1){hl=buf.readUInt16LE(8);off=10;} else if(major===2){hl=buf.readUInt32LE(8);off=12;} else if(major===3){hl=Number(buf.readBigUInt64LE(8));off=16;} else throw new Error('npy');
  const hs = buf.toString('utf8',off,off+hl).replace(/[\s\0]/g,'');
  const descr = /'descr':\s*'([^']+)'/.exec(hs)[1];
  const shape = JSON.parse('[' + /'shape':\s*\(([^)]*)\)/.exec(hs)[1].split(',').filter(x=>x!=='').map(Number).join(',') + ']');
  return { descr, shape, data: buf.subarray(off+hl) };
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
for(const k of ['issue','ptr','nums','role','pos','band','structure','path']){
  const p=parseNpy(k+'.npy');
  npy[k]=k==='issue'?decU5(p.data,p.shape[0]):typed(p.descr,p.data);
}

const replay = new Map();
for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){
  if(!line.trim())continue; const r=JSON.parse(line); replay.set(String(r.issue),r);
}

// ---------- 建立窗口 ----------
const windows = [];
for(let i=0;i<npy.issue.length;i++){
  const a=npy.ptr[i], b=npy.ptr[i+1];
  const rows=[];
  for(let r=a;r<b;r++) rows.push({ nums:Array.from(npy.nums.subarray(r*5,r*5+5)), role:Array.from(npy.role.subarray(r*5,r*5+5)) });
  windows.push({ issue:npy.issue[i], structure:npy.structure[i], path:Array.from(npy.path.subarray(i*5,i*5+5)), rows });
}
if(windows.length!==1490) fail('窗口不是1490');
if(windows.reduce((s,w)=>s+w.rows.length,0)!==1218195) fail('候选总数不是1218195');

const details = [];
const perwindow = [];
let totalSlots = 0;
const roleRecords = [];

for(const w of windows){
  if(w.rows.length===0){
    perwindow.push({ issue:w.issue, segment:Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late', empty:true, comparable:false, D_t:null, roleD:{}, dCounts:{D0:0,D1:0,D2:0,D3:0} });
    continue;
  }
  const actual = replay.get(w.issue).actual.map(Number);
  const actualSet = new Set(actual);
  const pathMult = new Map();
  for(const z of w.path) pathMult.set(z,(pathMult.get(z)||0)+1);
  // 校验每组：5个互异号码、角色多重集等于路径
  for(const row of w.rows){
    if(row.nums.length!==5 || new Set(row.nums).size!==5) fail('号码组非法 '+w.issue);
    if(row.nums.some(n=>n<1||n>35)) fail('号码范围非法 '+w.issue);
    const rm = new Map(); for(const z of row.role) rm.set(z,(rm.get(z)||0)+1);
    for(const [z,c] of pathMult) if(rm.get(z)!==c) fail('角色多重集不匹配 '+w.issue);
  }
  // 累计 A(t,r,n)
  const roleNum = new Map(); // role -> Map(num -> count)
  for(const row of w.rows){
    for(let c=0;c<5;c++){
      const z=row.role[c], n=row.nums[c];
      if(!roleNum.has(z)) roleNum.set(z,new Map());
      const m=roleNum.get(z); m.set(n,(m.get(n)||0)+1);
      totalSlots++;
    }
  }
  // 窗口恒等式
  let winSum=0;
  for(const [z,mult] of pathMult){
    const m=roleNum.get(z)||new Map();
    const s=[...m.values()].reduce((a,b)=>a+b,0);
    if(s!==mult*w.rows.length) fail('角色加总错误 '+w.issue+' '+z);
    winSum+=s;
  }
  if(winSum!==5*w.rows.length) fail('窗口槽位和错误 '+w.issue);

  const roleD = {};
  const dCounts = {D0:0,D1:0,D2:0,D3:0};
  const comparable = [];
  for(const [z,mult] of pathMult){
    const m = roleNum.get(z);
    const cands = [...m.entries()].map(([num,count])=>({num,count}));
    const K = cands.length;
    const counts = cands.map(x=>x.count);
    const distinct = new Set(counts).size;
    const mx=Math.max(...counts), mn=Math.min(...counts);
    const totalRole = [...m.values()].reduce((a,b)=>a+b,0);
    // 平均秩
    const sorted = cands.slice().sort((a,b)=>a.count-b.count);
    const rank = new Map();
    for(let i=0;i<sorted.length;i++){
      let j=i; while(j+1<sorted.length && sorted[j+1].count===sorted[i].count) j++;
      const avg=(i+1+j+1)/2;
      for(let k=i;k<=j;k++) rank.set(sorted[k].num,avg);
      i=j;
    }
    for(const c of cands){
      details.push({
        issue:w.issue, structure:w.structure, path:w.path, role:z, roleName:roleName(z), action:actionOf(z), actionName:ACTNAME[actionOf(z)],
        num:c.num, participation:c.count, share:c.count/totalRole, avgRank:rank.get(c.num),
        candidateCount:K, distinctValues:distinct, max:mx, min:mn, range:mx-mn, hasTies:distinct<K,
        actual:actualSet.has(c.num)?1:0,
      });
    }
    let cls;
    if(K===1) cls='D0';
    else if(distinct===1) cls='D1';
    else if(distinct===K) cls='D3';
    else cls='D2';
    dCounts[cls]++;
    roleRecords.push({ issue:w.issue, segment:Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late', structure:w.structure, role:z, roleName:roleName(z), action:actionOf(z), actionName:ACTNAME[actionOf(z)], cls, candidateCount:K, distinctValues:distinct, max:mx, min:mn, range:mx-mn, hasTies:distinct<K });
    if(cls==='D2'||cls==='D3'){
      let score=0, pairCount=0, tiePairs=0, highAlone=0, lowAlone=0, both=0, neither=0;
      for(let i=0;i<cands.length;i++) for(let j=i+1;j<cands.length;j++){
        const a=cands[i], b=cands[j];
        if(a.count===b.count){ tiePairs++; continue; }
        pairCount++;
        const high = a.count>b.count ? a : b;
        const low = a.count>b.count ? b : a;
        const yh = actualSet.has(high.num)?1:0, yl = actualSet.has(low.num)?1:0;
        const s = yh-yl;
        score+=s;
        if(s===1) highAlone++; else if(s===-1) lowAlone++; else if(yh&&yl) both++; else neither++;
      }
      const D = pairCount? score/pairCount : 0;
      roleD[z]=D;
      comparable.push({ z, D, pairCount, tiePairs, highAlone, lowAlone, both, neither });
    }
  }
  const D_t = comparable.length ? comparable.reduce((s,x)=>s+x.D,0)/comparable.length : null;
  perwindow.push({
    issue:w.issue, segment:Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late', empty:false,
    candidates:w.rows.length, comparable:comparable.length>0, comparableRoles:comparable.length, D_t, roleD, dCounts,
    roles:comparable.map(x=>({role:x.z,roleName:roleName(x.z),D:x.D,pairCount:x.pairCount,tiePairs:x.tiePairs,highAlone:x.highAlone,lowAlone:x.lowAlone,both:x.both,neither:x.neither})),
  });
}
if(totalSlots!==6090975) fail('总槽位不是6090975');

fs.writeFileSync(path.join(DIR,'R08_number_role_details.jsonl'), details.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R08_perwindow.jsonl'), perwindow.map(x=>JSON.stringify(x)).join('\n')+'\n');

// ---------- D0-D3 汇总 ----------
function discSummary(recs){
  const d={D0:0,D1:0,D2:0,D3:0};
  for(const r of recs) d[r.cls]++;
  const total=recs.length;
  return { total, D0:d.D0, D1:d.D1, D2:d.D2, D3:d.D3, prop:{D0:d.D0/total,D1:d.D1/total,D2:d.D2/total,D3:d.D3/total}, windows:new Set(recs.map(r=>r.issue)).size, candidateOccurrences:recs.reduce((s,r)=>s+r.candidateCount,0) };
}
const discrimination = {
  all: discSummary(roleRecords),
  early: discSummary(roleRecords.filter(r=>r.segment==='early')),
  late: discSummary(roleRecords.filter(r=>r.segment==='late')),
  byAction: Object.fromEntries([1,2,3,4,5].map(a=>[a, discSummary(roleRecords.filter(r=>r.action===a))])),
  byRole: Object.fromEntries([...new Set(roleRecords.map(r=>r.role))].sort((a,b)=>a-b).map(z=>[z, discSummary(roleRecords.filter(r=>r.role===z))])),
  byStructure: Object.fromEntries([30110,30020,20111,20201].map(s=>[s, discSummary(roleRecords.filter(r=>r.structure===s))])),
};
fs.writeFileSync(path.join(DIR,'R08_discrimination_summary.json'), JSON.stringify(discrimination,null,2));

// ---------- 配对明细 ----------
const pairLines = [];
for(const p of perwindow){
  if(p.empty) continue;
  for(const r of p.roles) pairLines.push(JSON.stringify({ issue:p.issue, segment:p.segment, role:r.role, roleName:r.roleName, D:r.D, pairCount:r.pairCount, tiePairs:r.tiePairs, highAlone:r.highAlone, lowAlone:r.lowAlone, both:r.both, neither:r.neither }));
}
fs.writeFileSync(path.join(DIR,'R08_pair_comparison.jsonl'), pairLines.join('\n')+'\n');

// ---------- 主要统计 ----------
function segMain(recs){
  const comp = recs.filter(r=>!r.empty && r.comparable);
  const Dt = comp.map(r=>r.D_t);
  const mean = a=>a.reduce((s,x)=>s+x,0)/a.length;
  let highAlone=0, lowAlone=0, both=0, neither=0, pairCount=0, tiePairs=0;
  for(const r of comp) for(const x of r.roles){ highAlone+=x.highAlone; lowAlone+=x.lowAlone; both+=x.both; neither+=x.neither; pairCount+=x.pairCount; tiePairs+=x.tiePairs; }
  return {
    windows: recs.length, valid: recs.filter(r=>!r.empty).length, comparableWindows: comp.length,
    comparableRoles: comp.reduce((s,r)=>s+r.comparableRoles,0),
    pairCount, tiePairs, highAlone, lowAlone, both, neither,
    meanD: comp.length?mean(Dt):null,
    pos: Dt.filter(x=>x>0).length, neg: Dt.filter(x=>x<0).length, zero: Dt.filter(x=>x===0).length,
  };
}
const segmentMain = { all:segMain(perwindow), early:segMain(perwindow.filter(r=>r.segment==='early')), late:segMain(perwindow.filter(r=>r.segment==='late')) };

// ---------- 角色/动作汇总 ----------
function roleAgg(roleList){
  const out={};
  for(const z of roleList){
    const comp = perwindow.filter(p=>!p.empty && p.roleD[z]!==undefined);
    const Dt = comp.map(p=>p.roleD[z]);
    const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
    out[z]={
      roleName:roleName(z), action:actionOf(z), actionName:ACTNAME[actionOf(z)],
      windowCount: roleRecords.filter(r=>r.role===z).length, comparableWindows:comp.length,
      meanD:mean(Dt), earlyMean:mean(comp.filter(p=>p.segment==='early').map(p=>p.roleD[z])), lateMean:mean(comp.filter(p=>p.segment==='late').map(p=>p.roleD[z])),
      d: discSummary(roleRecords.filter(r=>r.role===z)),
    };
  }
  return out;
}
const roleSummary = roleAgg([...new Set(roleRecords.map(r=>r.role))].sort((a,b)=>a-b));
fs.writeFileSync(path.join(DIR,'R08_role_summary.json'), JSON.stringify(roleSummary,null,2));
const actionSummary = {};
for(const a of [1,2,3,4,5]){
  const comp = perwindow.filter(p=>!p.empty && Object.keys(p.roleD).some(z=>actionOf(Number(z))===a));
  const Dt = comp.map(p=>{ const zs=Object.keys(p.roleD).filter(z=>actionOf(Number(z))===a); return zs.reduce((s,z)=>s+p.roleD[z],0)/zs.length; });
  const mean=x=>x.length?x.reduce((s,v)=>s+v,0)/x.length:null;
  actionSummary[a]={ actionName:ACTNAME[a], comparableWindows:comp.length, meanD:mean(Dt), earlyMean:mean(comp.filter(p=>p.segment==='early').map(p=>{const zs=Object.keys(p.roleD).filter(z=>actionOf(Number(z))===a);return zs.reduce((s,z)=>s+p.roleD[z],0)/zs.length;})), lateMean:mean(comp.filter(p=>p.segment==='late').map(p=>{const zs=Object.keys(p.roleD).filter(z=>actionOf(Number(z))===a);return zs.reduce((s,z)=>s+p.roleD[z],0)/zs.length;})), d: discSummary(roleRecords.filter(r=>r.action===a)) };
}
fs.writeFileSync(path.join(DIR,'R08_action_summary.json'), JSON.stringify(actionSummary,null,2));

// ---------- 区块 Bootstrap ----------
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const timeline = perwindow;
function blockBoot(domain, selector, blockLen=33, B=10000, seed=20261227){
  const rng=mulberry32(seed); const vals=[]; const eff=[]; let failed=0;
  const n=domain.length, bl=Math.min(blockLen,n);
  for(let b=0;b<B;b++){
    const sample=[]; while(sample.length<n){ const start=Math.floor(rng()*(n-bl+1)); for(let i=0;i<bl&&sample.length<n;i++) sample.push(domain[start+i]); }
    const sel=sample.map(i=>timeline[i]).map(w=>selector(w)).filter(v=>v!==null);
    if(!sel.length){failed++;continue;}
    vals.push(sel.reduce((s,x)=>s+x,0)/sel.length);
    eff.push(sel.length);
  }
  vals.sort((a,b)=>a-b);
  return { ci95:[vals[Math.floor(0.025*vals.length)],vals[Math.floor(0.975*vals.length)]], B, seed, blockLen:bl, originalN:n, failed, effMin:Math.min(...eff), effMax:Math.max(...eff), effMean:eff.reduce((a,b)=>a+b,0)/eff.length };
}
const allIdx=timeline.map((_,i)=>i);
const earlyIdx=timeline.map((w,i)=>w.segment==='early'?i:-1).filter(i=>i>=0);
const lateIdx=timeline.map((w,i)=>w.segment==='late'?i:-1).filter(i=>i>=0);
const mainSel = w => (w.comparable ? w.D_t : null);
const block = {
  all: blockBoot(allIdx, mainSel), early: blockBoot(earlyIdx, mainSel), late: blockBoot(lateIdx, mainSel),
};
const roleBoot = {};
for(const z of Object.keys(roleSummary)){
  roleBoot[z] = blockBoot(allIdx, w => (w.roleD[z]!==undefined ? w.roleD[z] : null));
}
const actionBoot = {};
for(const a of [1,2,3,4,5]){
  actionBoot[a] = blockBoot(allIdx, w => { const zs=Object.keys(w.roleD).filter(z=>actionOf(Number(z))===a); return zs.length? zs.reduce((s,z)=>s+w.roleD[z],0)/zs.length : null; });
}
fs.writeFileSync(path.join(DIR,'R08_block_bootstrap.json'), JSON.stringify({ main:block, role:roleBoot, action:actionBoot }, null, 2));
fs.writeFileSync(path.join(DIR,'R08_segment_summary.json'), JSON.stringify(segmentMain, null, 2));

// ---------- 审计 ----------
const audit = {
  checks: {
    windows1490: windows.length===1490,
    valid1486: windows.filter(w=>w.rows.length).length===1486,
    empty4: JSON.stringify(windows.filter(w=>w.rows.length===0).map(w=>w.issue))===JSON.stringify(['21046','22043','25002','26147']),
    candidates1218195: windows.reduce((s,w)=>s+w.rows.length,0)===1218195,
    totalSlots6090975: totalSlots===6090975,
    fiveDistinct: true, // 已在上方逐组校验
    roleMultiset: true, // 已在上方逐组校验
    pairTotals: pairLines.length>0,
    D0D1D2D3Exhaustive: roleRecords.every(r=>['D0','D1','D2','D3'].includes(r.cls)),
    scoreRange: perwindow.filter(p=>p.comparable).every(p=>p.roles.every(r=>r.D>=-1&&r.D<=1)),
    segmentSum: segmentMain.all.valid === segmentMain.early.valid + segmentMain.late.valid,
  },
  segmentMain, discrimination,
};
if(Object.values(audit.checks).some(v=>!v)) fail('审计失败 '+JSON.stringify(audit.checks));
fs.writeFileSync(path.join(DIR,'R08_final_audit.json'), JSON.stringify(audit,null,2));
const inputAudit = { windows:windows.length, candidates:windows.reduce((s,w)=>s+w.rows.length,0), totalSlots, roleRecords:roleRecords.length, numberRoleDetails:details.length };
fs.writeFileSync(path.join(DIR,'R08_input_audit.json'), JSON.stringify(inputAudit,null,2));

console.log('valid',windows.filter(w=>w.rows.length).length,'candidates',windows.reduce((s,w)=>s+w.rows.length,0),'totalSlots',totalSlots);
console.log('discrimination all',JSON.stringify(discrimination.all));
console.log('segmentMain',JSON.stringify(segmentMain,null,1));
console.log('block all',JSON.stringify(block.all));
