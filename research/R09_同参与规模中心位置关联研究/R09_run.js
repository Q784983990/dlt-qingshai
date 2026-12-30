// R09 同角色、同参与规模条件下的档内中心位置关联研究
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');
const R08 = path.join(DIR, '..', 'R08_同角色号码参与规模关联研究');

function fail(msg){ console.error('FAIL-FAST:', msg); process.exit(1); }
const ACT=[[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
const BAND=['热','偏上','均','偏下','冷'];
const ACTNAME=['','保持','变档','进档','退档','跨档'];
function roleName(z){const o=Math.floor(z/5),n=z%5;return `${String(o)}${String(n)} ${BAND[o]}→${BAND[n]}`;}
function actionOf(z){return ACT[Math.floor(z/5)][z%5];}
function L(pos){return Math.abs(pos-4);}

// NPY 解析
function parseNpy(file){
  const buf=fs.readFileSync(path.join(NPY_DIR,file));
  if(buf.toString('latin1',0,6)!=='\x93NUMPY')throw new Error('magic');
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
for(const k of ['issue','ptr','nums','role','pos','band','structure','path']){
  const p=parseNpy(k+'.npy'); npy[k]=k==='issue'?decU5(p.data,p.shape[0]):typed(p.descr,p.data);
}

const replay=new Map();
for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){
  if(!line.trim())continue;const r=JSON.parse(line);replay.set(String(r.issue),r);
}

// 窗口
const windows=[];
for(let i=0;i<npy.issue.length;i++){
  const a=npy.ptr[i],b=npy.ptr[i+1];
  const rows=[];
  for(let r=a;r<b;r++)rows.push({nums:Array.from(npy.nums.subarray(r*5,r*5+5)),role:Array.from(npy.role.subarray(r*5,r*5+5))});
  windows.push({issue:npy.issue[i],structure:npy.structure[i],path:Array.from(npy.path.subarray(i*5,i*5+5)),pos:Array.from(npy.pos.subarray(i*35,i*35+35)),band:Array.from(npy.band.subarray(i*35,i*35+35)),rows});
}
if(windows.length!==1490)fail('1490');

// 重建 A 与位置核对
const details=[];
const roleRecords=[];
let totalSlots=0;
const r08detail=new Map();
for(const line of fs.readFileSync(path.join(R08,'R08_number_role_details.jsonl'),'utf8').split(/\r?\n/)){
  if(!line.trim())continue;const r=JSON.parse(line);r08detail.set(`${r.issue}|${r.role}|${r.num}`,r);
}

for(const w of windows){
  if(w.rows.length===0)continue;
  const actualSet=new Set(replay.get(w.issue).actual.map(Number));
  const pathMult=new Map();for(const z of w.path)pathMult.set(z,(pathMult.get(z)||0)+1);
  // 位置核查
  for(const b of [0,1,2,3,4]){
    const idx=[];for(let n=0;n<35;n++)if(w.band[n]===b)idx.push(n);
    if(idx.length!==7)fail('档位不是7 '+w.issue);
    const ps=idx.map(n=>w.pos[n]);if(new Set(ps).size!==7||ps.some(p=>p<1||p>7))fail('档内位置非法 '+w.issue);
  }
  const roleNum=new Map();
  for(const row of w.rows)for(let c=0;c<5;c++){const z=row.role[c],n=row.nums[c];if(!roleNum.has(z))roleNum.set(z,new Map());const m=roleNum.get(z);m.set(n,(m.get(n)||0)+1);totalSlots++;}
  for(const [z,mult] of pathMult){
    const m=roleNum.get(z)||new Map();
    const total=[...m.values()].reduce((a,b)=>a+b,0);
    if(total!==mult*w.rows.length)fail('角色加总 '+w.issue);
    const cands=[...m.entries()].map(([num,count])=>({num,count}));
    const counts=cands.map(x=>x.count),distinct=new Set(counts).size,K=cands.length;
    let cls=K===1?'D0':distinct===1?'D1':distinct===K?'D3':'D2';
    roleRecords.push({issue:w.issue,segment:Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late',structure:w.structure,role:z,roleName:roleName(z),action:actionOf(z),actionName:ACTNAME[actionOf(z)],cls,candidateCount:K});
    for(const c of cands){
      const pos=w.pos[c.num-1], band=w.band[c.num-1];
      if(band!==Math.floor(z/5))fail('原档不一致 '+w.issue+' '+z+' '+c.num);
      const rec={issue:w.issue,segment:Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late',structure:w.structure,role:z,roleName:roleName(z),action:actionOf(z),actionName:ACTNAME[actionOf(z)],num:c.num,participation:c.count,pos,band,L:L(pos),candidateCount:K,sourceClass:cls};
      const r8=r08detail.get(`${w.issue}|${z}|${c.num}`);
      if(!r8||r8.participation!==c.count||r8.role!==z||r8.num!==c.num)fail('R08明细不一致 '+w.issue+' '+z+' '+c.num);
      details.push(rec);
    }
  }
}
if(totalSlots!==6090975)fail('totalSlots');
if(details.length!==27475)fail('27475');
if(roleRecords.length!==5949)fail('5949');
fs.writeFileSync(path.join(DIR,'R09_number_position_details.jsonl'),details.map(x=>JSON.stringify(x)).join('\n')+'\n');

// 生成同参与次数号码对
const pairs=[];
const pairSet=new Set();
let allPairs=0,diffPairs=0,samePairs=0;
for(const w of windows){
  if(w.rows.length===0)continue;
  const roleNum=new Map();
  for(const row of w.rows)for(let c=0;c<5;c++){const z=row.role[c],n=row.nums[c];if(!roleNum.has(z))roleNum.set(z,new Map());const m=roleNum.get(z);m.set(n,(m.get(n)||0)+1);}
  for(const [z,m] of roleNum){
    const arr=[...m.entries()].map(([num,count])=>({num,count}));
    const K=arr.length,counts=arr.map(x=>x.count),distinct=new Set(counts).size;
    let cls=K===1?'D0':distinct===1?'D1':distinct===K?'D3':'D2';
    for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){
      allPairs++;
      const a=arr[i],b=arr[j];
      if(a.count!==b.count){diffPairs++;continue;}
      samePairs++;
      const key=`${w.issue}|${z}|${Math.min(a.num,b.num)}|${Math.max(a.num,b.num)}`;
      if(pairSet.has(key))fail('重复对 '+key);
      pairSet.add(key);
      const lo=a.num<b.num?a:b, hi=a.num<b.num?b:a;
      const pla=w.pos[lo.num-1], plb=w.pos[hi.num-1];
      pairs.push({issue:w.issue,segment:Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late',structure:w.structure,targetPath:w.path,role:z,roleName:roleName(z),action:actionOf(z),actionName:ACTNAME[actionOf(z)],sourceClass:cls,numA:lo.num,numB:hi.num,participationA:lo.count,participationB:hi.count,posA:pla,posB:plb,LA:L(pla),LB:L(plb),centerDiff:L(pla)!==L(plb),bandA:w.band[lo.num-1],bandB:w.band[hi.num-1]});
    }
  }
}
if(allPairs!==61319||diffPairs!==14394||samePairs!==46925)fail(`对数量 ${allPairs}/${diffPairs}/${samePairs}`);
fs.writeFileSync(path.join(DIR,'R09_equal_participation_pairs.jsonl'),pairs.map(x=>JSON.stringify(x)).join('\n')+'\n');

// 汇总与配对（读实际开奖）
const seg=issue=>Number(issue)>=17001&&Number(issue)<=21150?'early':'late';
const winStrata=new Map(); // issue -> Map(key -> {sum,count})
function addStrata(issue,key,score){ if(!winStrata.has(issue))winStrata.set(issue,new Map()); const m=winStrata.get(issue); if(!m.has(key))m.set(key,{sum:0,count:0}); const o=m.get(key);o.sum+=score;o.count++; }

const pairRows=[];
for(const p of pairs){
  const actualSet=new Set(replay.get(p.issue).actual.map(Number));
  let inner,outer;
  let diff = p.LA!==p.LB;
  if(diff){ if(p.LA<p.LB){inner=p.numA;outer=p.numB;} else {inner=p.numB;outer=p.numA;} }
  let score=null, yi=null, yo=null;
  if(diff){ yi=actualSet.has(inner)?1:0; yo=actualSet.has(outer)?1:0; score=yi-yo; }
  const rec={issue:p.issue,segment:p.segment,structure:p.structure,role:p.role,roleName:p.roleName,action:p.action,actionName:p.actionName,sourceClass:p.sourceClass,numA:p.numA,numB:p.numB,participationA:p.participationA,participationB:p.participationB,posA:p.posA,posB:p.posB,LA:p.LA,LB:p.LB,centerDiff:diff};
  if(diff){ rec.inner=inner;rec.outer=outer;rec.Yinner=yi;rec.Youter=yo;rec.score=score; }
  pairRows.push(rec);
  if(diff){
    addStrata(p.issue,'main',score);
    addStrata(p.issue,'action_'+p.action,score);
    addStrata(p.issue,'role_'+p.role,score);
    addStrata(p.issue,'structure_'+p.structure,score);
    addStrata(p.issue,'source_'+p.sourceClass,score);
    const dl=Math.min(p.LA,p.LB), dh=Math.max(p.LA,p.LB);
    addStrata(p.issue,'dist_'+dl+'_'+dh,score);
    if(p.LA===0||p.LB===0){
      addStrata(p.issue,'center4_all',score);
      if(dh===1)addStrata(p.issue,'center4_d1',score);
      else if(dh===2)addStrata(p.issue,'center4_d2',score);
      else if(dh===3)addStrata(p.issue,'center4_d3',score);
    }
  }
}

function strataStat(key,recs=windows){
  const vals=[];
  for(const w of recs){ const m=winStrata.get(w.issue); if(m&&m.has(key)){ const o=m.get(key); vals.push(o.sum/o.count); } }
  const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
  const pos=vals.filter(x=>x>0).length,neg=vals.filter(x=>x<0).length,zero=vals.filter(x=>x===0).length;
  return {comparableWindows:vals.length,meanD:mean(vals),pos,neg,zero};
}
const pairSummary={
  main:{...strataStat('main'),raw:{}}, 
  distances:Object.fromEntries([[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]].map(([a,b])=>[`${a}_${b}`,strataStat(`dist_${a}_${b}`)])),
  center4:{all:strataStat('center4_all'),d1:strataStat('center4_d1'),d2:strataStat('center4_d2'),d3:strataStat('center4_d3')},
  actions:Object.fromEntries([1,2,3,4,5].map(a=>[a,strataStat('action_'+a)])),
  roles:Object.fromEntries([...new Set(pairs.map(p=>p.role))].sort((a,b)=>a-b).map(z=>[z,strataStat('role_'+z)])),
  structures:Object.fromEntries([30110,30020,20111,20201].map(s=>[s,strataStat('structure_'+s)])),
  sources:{D1:strataStat('source_D1'),D2:strataStat('source_D2')},
};
fs.writeFileSync(path.join(DIR,'R09_pair_summary.json'),JSON.stringify(pairSummary,null,2));

// 每窗口D_t与分段
const perwindow=windows.map(w=>{
  const m=winStrata.get(w.issue);
  if(w.rows.length===0||!m)return {issue:w.issue,segment:seg(w.issue),empty:true,D_t:null};
  if(!m.has('main'))return {issue:w.issue,segment:seg(w.issue),empty:false,comparable:false,D_t:null};
  const o=m.get('main');return {issue:w.issue,segment:seg(w.issue),empty:false,comparable:true,D_t:o.sum/o.count};
});
fs.writeFileSync(path.join(DIR,'R09_perwindow.jsonl'),perwindow.map(x=>JSON.stringify(x)).join('\n')+'\n');
function segSummary(recs){const comp=recs.filter(r=>r.comparable);const vals=comp.map(r=>r.D_t);const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;return{windows:recs.length,valid:recs.filter(r=>!r.empty).length,comparable:comp.length,meanD:mean(vals),pos:vals.filter(x=>x>0).length,neg:vals.filter(x=>x<0).length,zero:vals.filter(x=>x===0).length};}
const segmentSummary={all:segSummary(perwindow),early:segSummary(perwindow.filter(r=>r.segment==='early')),late:segSummary(perwindow.filter(r=>r.segment==='late'))};
fs.writeFileSync(path.join(DIR,'R09_segment_summary.json'),JSON.stringify(segmentSummary,null,2));

// 中心距离区分能力
const centerDiffPairs=pairRows.filter(p=>p.centerDiff);
const centerSamePairs=pairRows.filter(p=>!p.centerDiff);
const discSummary={
  equalPairs:pairs.length,centerDiff:centerDiffPairs.length,centerSame:centerSamePairs.length,
  diffProp:centerDiffPairs.length/pairs.length,
  windows:new Set(pairs.map(p=>p.issue)).size,
  windowRoles:new Set(pairs.map(p=>p.issue+'|'+p.role)).size,
  noDistinguishWindows:windows.filter(w=>{const m=winStrata.get(w.issue);return !m||!m.has('main');}).length,
  bySource:{D1:{diff:pairRows.filter(p=>p.sourceClass==='D1'&&p.centerDiff).length,same:pairRows.filter(p=>p.sourceClass==='D1'&&!p.centerDiff).length},D2:{diff:pairRows.filter(p=>p.sourceClass==='D2'&&p.centerDiff).length,same:pairRows.filter(p=>p.sourceClass==='D2'&&!p.centerDiff).length}},
  byAction:Object.fromEntries([1,2,3,4,5].map(a=>[a,{diff:pairRows.filter(p=>p.action===a&&p.centerDiff).length,same:pairRows.filter(p=>p.action===a&&!p.centerDiff).length}])),
  byRole:Object.fromEntries([...new Set(pairs.map(p=>p.role))].sort((a,b)=>a-b).map(z=>[z,{diff:pairRows.filter(p=>p.role===z&&p.centerDiff).length,same:pairRows.filter(p=>p.role===z&&!p.centerDiff).length}])),
  byStructure:Object.fromEntries([30110,30020,20111,20201].map(s=>[s,{diff:pairRows.filter(p=>p.structure===s&&p.centerDiff).length,same:pairRows.filter(p=>p.structure===s&&!p.centerDiff).length}])),
  contrasts:Object.fromEntries([[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]].map(([a,b])=>[`${a}_${b}`,pairRows.filter(p=>p.centerDiff&&Math.min(p.LA,p.LB)===a&&Math.max(p.LA,p.LB)===b).length])),
  sameDistance:Object.fromEntries([1,2,3].map(d=>[`${d}_${d}`,pairRows.filter(p=>!p.centerDiff&&p.LA===d).length])),
};
if(discSummary.centerDiff+discSummary.centerSame!==46925)fail('距离加总');
fs.writeFileSync(path.join(DIR,'R09_discrimination_summary.json'),JSON.stringify(discSummary,null,2));

// 第4位专项汇总
const center4Summary={};
for(const key of ['all','d1','d2','d3']){
  const recs = key==='all'?centerDiffPairs.filter(p=>p.LA===0||p.LB===0):centerDiffPairs.filter(p=>{if(!(p.LA===0||p.LB===0))return false;const dh=Math.max(p.LA,p.LB);return key==='d1'?dh===1:key==='d2'?dh===2:dh===3;});
  let innerAlone=0,outerAlone=0,both=0,neither=0;
  for(const p of recs){ if(p.score===1)innerAlone++; else if(p.score===-1)outerAlone++; else if(p.Yinner&&p.Youter)both++; else neither++; }
  center4Summary[key]={pairs:recs.length,innerAlone,outerAlone,both,neither,meanD:strataStat(key==='all'?'center4_all':'center4_'+key).meanD,early:null,late:null};
}
fs.writeFileSync(path.join(DIR,'R09_center4_summary.json'),JSON.stringify(center4Summary,null,2));

// 位置汇总
const posSum={};
for(const p of [1,2,3,4,5,6,7]){
  const recs=details.filter(d=>d.pos===p);
  const actual=recs.filter(d=>replay.get(d.issue).actual.map(Number).includes(d.num)).length;
  posSum[p]={occurrences:recs.length,windows:new Set(recs.map(d=>d.issue)).size,roles:new Set(recs.map(d=>d.role)).size,actual,rate:actual/recs.length,expected:5/35,diff:actual-recs.length*(5/35),ratio:actual/(recs.length*(5/35))};
}
const distanceSummary={};
for(const d of [0,1,2,3]){
  const recs=details.filter(x=>L(x.pos)===d);
  const actual=recs.filter(x=>replay.get(x.issue).actual.map(Number).includes(x.num)).length;
  distanceSummary[d]={occurrences:recs.length,actual,rate:actual/recs.length,expected:5/35,diff:actual-recs.length*(5/35),ratio:actual/(recs.length*(5/35))};
}
fs.writeFileSync(path.join(DIR,'R09_position_summary.json'),JSON.stringify(posSum,null,2));
fs.writeFileSync(path.join(DIR,'R09_distance_summary.json'),JSON.stringify(distanceSummary,null,2));

// 分层汇总
const roleSummary=Object.fromEntries([...new Set(pairs.map(p=>p.role))].sort((a,b)=>a-b).map(z=>[z,{roleName:roleName(z),action:actionOf(z),actionName:ACTNAME[actionOf(z)],pairs:pairs.filter(p=>p.role===z).length,centerDiff:discSummary.byRole[z].diff,centerSame:discSummary.byRole[z].same,meanD:strataStat('role_'+z).meanD,early:null,late:null}]));
fs.writeFileSync(path.join(DIR,'R09_role_summary.json'),JSON.stringify(roleSummary,null,2));
const actionSummary=Object.fromEntries([1,2,3,4,5].map(a=>[a,{actionName:ACTNAME[a],pairs:pairs.filter(p=>p.action===a).length,centerDiff:discSummary.byAction[a].diff,centerSame:discSummary.byAction[a].same,meanD:strataStat('action_'+a).meanD,structuralNoSample:a===2}]));
fs.writeFileSync(path.join(DIR,'R09_action_summary.json'),JSON.stringify(actionSummary,null,2));
const structureSummary=Object.fromEntries([30110,30020,20111,20201].map(s=>[s,{pairs:pairs.filter(p=>p.structure===s).length,centerDiff:discSummary.byStructure[s].diff,centerSame:discSummary.byStructure[s].same,meanD:strataStat('structure_'+s).meanD}]));
fs.writeFileSync(path.join(DIR,'R09_structure_summary.json'),JSON.stringify(structureSummary,null,2));
const sourceSummary={D1:{pairs:pairs.filter(p=>p.sourceClass==='D1').length,centerDiff:discSummary.bySource.D1.diff,centerSame:discSummary.bySource.D1.same,meanD:strataStat('source_D1').meanD},D2:{pairs:pairs.filter(p=>p.sourceClass==='D2').length,centerDiff:discSummary.bySource.D2.diff,centerSame:discSummary.bySource.D2.same,meanD:strataStat('source_D2').meanD}};
fs.writeFileSync(path.join(DIR,'R09_source_summary.json'),JSON.stringify(sourceSummary,null,2));

// 多指标区块 Bootstrap
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const metricKeys=['main','center4_all','center4_d1','center4_d2','center4_d3','dist_0_1','dist_0_2','dist_0_3','dist_1_2','dist_1_3','dist_2_3','action_1','action_2','action_3','action_4','action_5',...[...new Set(pairs.map(p=>p.role))].sort((a,b)=>a-b).map(z=>'role_'+z),'structure_30110','structure_30020','structure_20111','structure_20201','source_D1','source_D2'];
function blockBootMulti(domain,blockLen=33,B=10000,seed=20261227){
  const rng=mulberry32(seed);const acc={};for(const k of metricKeys)acc[k]=[];const eff=[];let failed=0;
  const n=domain.length,bl=Math.min(blockLen,n);
  for(let b=0;b<B;b++){
    const sample=[];while(sample.length<n){const start=Math.floor(rng()*(n-bl+1));for(let i=0;i<bl&&sample.length<n;i++)sample.push(domain[start+i]);}
    const sel=sample.map(i=>windows[i]).filter(w=>w.rows.length);
    if(!sel.length){failed++;continue;}
    const val={};for(const k of metricKeys)val[k]=[];
    for(const w of sel){const m=winStrata.get(w.issue);if(!m)continue;for(const k of metricKeys)if(m.has(k))val[k].push(m.get(k).sum/m.get(k).count);}
    for(const k of metricKeys){ if(val[k].length)acc[k].push(val[k].reduce((s,x)=>s+x,0)/val[k].length); else acc[k].push(null); }
    eff.push(sel.length);
  }
  function quantile(arr){const v=arr.filter(x=>x!==null).sort((a,b)=>a-b);if(!v.length)return null;return[v[Math.floor(0.025*v.length)],v[Math.floor(0.975*v.length)]];}
  const out={};for(const k of metricKeys){const v=acc[k].filter(x=>x!==null);out[k]={ci95:quantile(acc[k]),effectiveB:v.length,pointEstimate:v.length?v.reduce((s,x)=>s+x,0)/v.length:null};}
  return {metrics:out,B,seed,blockLen:bl,originalN:n,failed,effMin:Math.min(...eff),effMax:Math.max(...eff),effMean:eff.reduce((a,b)=>a+b,0)/eff.length};
}
const allIdx=windows.map((_,i)=>i);
const earlyIdx=windows.map((w,i)=>w.issue&&Number(w.issue)>=17001&&Number(w.issue)<=21150?i:-1).filter(i=>i>=0);
const lateIdx=windows.map((w,i)=>w.issue&&Number(w.issue)>=22001&&Number(w.issue)<=26147?i:-1).filter(i=>i>=0);
const block={all:blockBootMulti(allIdx),early:blockBootMulti(earlyIdx),late:blockBootMulti(lateIdx)};
fs.writeFileSync(path.join(DIR,'R09_block_bootstrap.json'),JSON.stringify(block,null,2));

const inputAudit={windows:windows.length,valid:windows.filter(w=>w.rows.length).length,candidates:windows.reduce((s,w)=>s+w.rows.length,0),totalSlots,details:details.length,roleRecords:roleRecords.length,equalPairs:pairs.length,allPairs,diffPairs,samePairs};
fs.writeFileSync(path.join(DIR,'R09_input_audit.json'),JSON.stringify(inputAudit,null,2));
console.log('details',details.length,'roleRecords',roleRecords.length,'pairs',pairs.length,'centerDiff',discSummary.centerDiff,'centerSame',discSummary.centerSame);
console.log('segment',JSON.stringify(segmentSummary));
console.log('main',JSON.stringify(pairSummary.main));
