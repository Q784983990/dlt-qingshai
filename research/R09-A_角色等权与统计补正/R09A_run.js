// R09-A 角色等权计算错误修正与统计补全
const fs=require('fs');
const path=require('path');

const DIR=__dirname;
const ROOT=path.join(DIR,'..','DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR=path.join(DIR,'..','名额诊断_首轮','npy');

function fail(msg){console.error('FAIL-FAST:',msg);process.exit(1);}
const ACT=[[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
const BAND=['热','偏上','均','偏下','冷'];
const ACTNAME=['','保持','变档','进档','退档','跨档'];
function roleName(z){const o=Math.floor(z/5),n=z%5;return `${String(z).padStart(2,'0')} ${BAND[o]}→${BAND[n]}`;}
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

// 重建明细与对
const details=[];
let totalSlots=0;
const prePairs=[];
for(const w of windows){
  if(w.rows.length===0)continue;
  const actualSet=new Set(replay.get(w.issue).actual.map(Number));
  const roleNum=new Map();
  for(const row of w.rows)for(let c=0;c<5;c++){const z=row.role[c],n=row.nums[c];if(!roleNum.has(z))roleNum.set(z,new Map());const m=roleNum.get(z);m.set(n,(m.get(n)||0)+1);totalSlots++;}
  for(const [z,m] of roleNum){
    const arr=[...m.entries()].map(([num,count])=>({num,count}));
    const K=arr.length,counts=arr.map(x=>x.count),distinct=new Set(counts).size;
    let cls=K===1?'D0':distinct===1?'D1':distinct===K?'D3':'D2';
    for(const c of arr){
      const pos=w.pos[c.num-1];
      details.push({issue:w.issue,segment:Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late',structure:w.structure,role:z,roleName:roleName(z),action:actionOf(z),actionName:ACTNAME[actionOf(z)],num:c.num,participation:c.count,pos,band:w.band[c.num-1],L:L(pos),candidateCount:K,sourceClass:cls});
    }
    for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){
      const a=arr[i],b=arr[j];
      if(a.count!==b.count)continue;
      const lo=a.num<b.num?a:b, hi=a.num<b.num?b:a;
      const pla=w.pos[lo.num-1],plb=w.pos[hi.num-1];
      prePairs.push({issue:w.issue,segment:Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late',structure:w.structure,targetPath:w.path,role:z,roleName:roleName(z),action:actionOf(z),actionName:ACTNAME[actionOf(z)],sourceClass:cls,numA:lo.num,numB:hi.num,participationA:lo.count,participationB:hi.count,bandA:w.band[lo.num-1],bandB:w.band[hi.num-1],posA:pla,posB:plb,LA:L(pla),LB:L(plb),centerDiff:L(pla)!==L(plb)});
    }
  }
}
if(totalSlots!==6090975||details.length!==27475||prePairs.length!==46925)fail('重建数量错误');
fs.writeFileSync(path.join(DIR,'R09A_number_position_details.jsonl'),details.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R09A_pre_draw_pairs.jsonl'),prePairs.map(x=>JSON.stringify(x)).join('\n')+'\n');

// 评价对
const evaluated=[];
for(const p of prePairs){
  if(!p.centerDiff){evaluated.push({...p,actual:null,inner:null,outer:null,Yinner:null,Youter:null,score:null,result:null});continue;}
  const actual=replay.get(p.issue).actual.map(Number);
  const actualSet=new Set(actual);
  const inner=p.LA<p.LB?p.numA:p.numB, outer=p.LA<p.LB?p.numB:p.numA;
  const yi=actualSet.has(inner)?1:0, yo=actualSet.has(outer)?1:0;
  const score=yi-yo;
  const result=score===1?'innerAlone':score===-1?'outerAlone':(yi&&yo)?'both':'neither';
  evaluated.push({...p,actual,inner,outer,Yinner:yi,Youter:yo,score,result});
}
fs.writeFileSync(path.join(DIR,'R09A_evaluated_pairs.jsonl'),evaluated.map(x=>JSON.stringify(x)).join('\n')+'\n');

// 指标键与三级计算
function keysFor(p){
  const ks=['main'];
  ks.push('action_'+p.action,'role_'+p.role,'structure_'+p.structure,'source_'+p.sourceClass);
  const dl=Math.min(p.LA,p.LB),dh=Math.max(p.LA,p.LB);
  ks.push('dist_'+dl+'_'+dh);
  if(p.LA===0||p.LB===0){ks.push('center4_all');if(dh===1)ks.push('center4_d1');else if(dh===2)ks.push('center4_d2');else if(dh===3)ks.push('center4_d3');}
  return ks;
}
const winKeyRole=new Map(); // issue -> key -> role -> {sum,count}
for(const p of evaluated){
  if(!p.centerDiff)continue;
  const issue=p.issue;
  if(!winKeyRole.has(issue))winKeyRole.set(issue,new Map());
  const km=winKeyRole.get(issue);
  for(const k of keysFor(p)){
    if(!km.has(k))km.set(k,new Map());
    const rm=km.get(k);
    if(!rm.has(p.role))rm.set(p.role,{sum:0,count:0});
    const o=rm.get(p.role);o.sum+=p.score;o.count++;
  }
}
function keyScores(issue){
  const km=winKeyRole.get(issue);if(!km)return{};
  const out={};
  for(const [k,rm] of km){
    const roleMeans=[...rm.values()].map(o=>o.sum/o.count);
    const corrected=roleMeans.reduce((s,x)=>s+x,0)/roleMeans.length;
    const oldSum=[...rm.values()].reduce((s,o)=>s+o.sum,0);
    const oldCount=[...rm.values()].reduce((s,o)=>s+o.count,0);
    out[k]={corrected,old:oldSum/oldCount,roleCount:roleMeans.length,pairCount:oldCount};
  }
  return out;
}

// perwindow 与 17001
const perwindow=[];
const rolePerwindow=[];
for(const w of windows){
  const seg=Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late';
  if(w.rows.length===0){perwindow.push({issue:w.issue,segment:seg,structure:null,empty:true,comparable:false,validRoleCount:0,validPairCount:0,roleDetails:[],oldPairWeightedD:null,correctedRoleEqualD:null,difference:null,changed:false});continue;}
  const km=winKeyRole.get(w.issue);
  const roleDetails=[];
  let validPairCount=0;
  if(km&&km.has('main')){
    const rm=km.get('main');
    for(const [role,o] of rm){roleDetails.push({role,roleName:roleName(role),action:actionOf(role),validPairCount:o.count,scoreSum:o.sum,roleMeanD:o.sum/o.count});validPairCount+=o.count;}
  }
  const sc=keyScores(w.issue);
  const main=sc['main'];
  const oldD=main?main.old:null, newD=main?main.corrected:null;
  perwindow.push({issue:w.issue,segment:seg,structure:w.structure,empty:false,comparable:!!main,validRoleCount:main?main.roleCount:0,validPairCount,roleDetails,oldPairWeightedD:oldD,correctedRoleEqualD:newD,difference:newD!==null&&oldD!==null?newD-oldD:null,changed:newD!==null&&oldD!==null&&Math.abs(newD-oldD)>1e-12});
  if(main){for(const r of roleDetails)rolePerwindow.push({issue:w.issue,segment:seg,role:r.role,roleName:r.roleName,action:r.action,validPairCount:r.validPairCount,scoreSum:r.scoreSum,roleMeanD:r.roleMeanD});}
}
fs.writeFileSync(path.join(DIR,'R09A_role_perwindow.jsonl'),rolePerwindow.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R09A_perwindow.jsonl'),perwindow.map(x=>JSON.stringify(x)).join('\n')+'\n');

// 17001 案例
const c17001=perwindow.find(p=>p.issue==='17001');
fs.writeFileSync(path.join(DIR,'R09A_case_17001.json'),JSON.stringify({issue:'17001',roleDetails:c17001.roleDetails,oldPairWeightedD:c17001.oldPairWeightedD,correctedRoleEqualD:c17001.correctedRoleEqualD},null,2));

// 新旧对比
const changed=perwindow.filter(p=>p.changed).length;
const oldNew={main:{oldAll:mean(perwindow.filter(p=>p.comparable).map(p=>p.oldPairWeightedD)),newAll:mean(perwindow.filter(p=>p.comparable).map(p=>p.correctedRoleEqualD)),changedWindows:changed,posToNeg:0,negToPos:0,zeroToNonzero:0,nonzeroToZero:0}};
for(const p of perwindow){if(!p.comparable)continue;const o=p.oldPairWeightedD,n=p.correctedRoleEqualD;if(o>1e-12&&n<-1e-12)oldNew.main.posToNeg++;else if(o<-1e-12&&n>1e-12)oldNew.main.negToPos++;else if(Math.abs(o)<1e-12&&Math.abs(n)>1e-12)oldNew.main.zeroToNonzero++;else if(Math.abs(o)>1e-12&&Math.abs(n)<1e-12)oldNew.main.nonzeroToZero++;}
fs.writeFileSync(path.join(DIR,'R09A_old_new_comparison.json'),JSON.stringify(oldNew,null,2));
function mean(a){return a.length?a.reduce((s,x)=>s+x,0)/a.length:null;}

// 汇总（使用 keyScores）
function metricSummary(key,recs=windows){
  const vals=[];
  for(const w of recs){const sc=keyScores(w.issue);if(sc[key])vals.push(sc[key].corrected);}
  return {comparableWindows:vals.length,meanD:mean(vals),pos:vals.filter(x=>x>1e-12).length,neg:vals.filter(x=>x<-1e-12).length,zero:vals.filter(x=>Math.abs(x)<=1e-12).length,oldMeanD:mean(recs.map(w=>{const sc=keyScores(w.issue);return sc[key]?sc[key].old:null;}).filter(x=>x!==null))};
}
const pairSummary={
  main:metricSummary('main'),
  center4:{all:metricSummary('center4_all'),d1:metricSummary('center4_d1'),d2:metricSummary('center4_d2'),d3:metricSummary('center4_d3')},
  distances:Object.fromEntries([[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]].map(([a,b])=>[`${a}_${b}`,metricSummary(`dist_${a}_${b}`)])),
  actions:Object.fromEntries([1,2,3,4,5].map(a=>[a,metricSummary('action_'+a)])),
  roles:Object.fromEntries([...new Set(prePairs.map(p=>p.role))].sort((a,b)=>a-b).map(z=>[z,metricSummary('role_'+z)])),
  structures:Object.fromEntries([30110,30020,20111,20201].map(s=>[s,metricSummary('structure_'+s)])),
  sources:{D1:metricSummary('source_D1'),D2:metricSummary('source_D2')},
};
fs.writeFileSync(path.join(DIR,'R09A_pair_summary.json'),JSON.stringify(pairSummary,null,2));

// 第4位专项
const center4Summary={};
for(const key of ['all','d1','d2','d3']){const k=key==='all'?'center4_all':'center4_'+key;center4Summary[key]=metricSummary(k);}
fs.writeFileSync(path.join(DIR,'R09A_center4_summary.json'),JSON.stringify(center4Summary,null,2));

// 位置/距离
function posAgg(recs){const out={};for(const p of [1,2,3,4,5,6,7]){const rr=recs.filter(d=>d.pos===p);const actual=rr.filter(d=>replay.get(d.issue).actual.map(Number).includes(d.num)).length;out[p]={occurrences:rr.length,actual,rate:actual/rr.length,expected:5/35,diff:actual-rr.length*(5/35),ratio:actual/(rr.length*(5/35))};}return out;}
const positionSummary={A:posAgg(details)};
// 口径B: 期号+号码去重
const uniqIssueNum=new Map();for(const d of details){const k=d.issue+'|'+d.num;if(!uniqIssueNum.has(k))uniqIssueNum.set(k,d);}
positionSummary.B=posAgg([...uniqIssueNum.values()]);
// 口径C: 参与对按期号+角色+号码去重
const pairDetails=new Map();for(const p of prePairs){const k=p.issue+'|'+p.role+'|'+p.numA;const d=details.find(x=>x.issue===p.issue&&x.role===p.role&&x.num===p.numA);if(d&&!pairDetails.has(k))pairDetails.set(k,d);const k2=p.issue+'|'+p.role+'|'+p.numB;const d2=details.find(x=>x.issue===p.issue&&x.role===p.role&&x.num===p.numB);if(d2&&!pairDetails.has(k2))pairDetails.set(k2,d2);}
positionSummary.C=posAgg([...pairDetails.values()]);
const pairDetailsIssueNum=new Map();for(const d of pairDetails.values()){const k=d.issue+'|'+d.num;if(!pairDetailsIssueNum.has(k))pairDetailsIssueNum.set(k,d);}
positionSummary.D=posAgg([...pairDetailsIssueNum.values()]);
fs.writeFileSync(path.join(DIR,'R09A_position_summary.json'),JSON.stringify(positionSummary,null,2));
const distanceSummary={};
for(const d of [0,1,2,3]){const rr=details.filter(x=>x.L===d);const actual=rr.filter(x=>replay.get(x.issue).actual.map(Number).includes(x.num)).length;distanceSummary[d]={occurrences:rr.length,actual,rate:actual/rr.length,expected:5/35,diff:actual-rr.length*(5/35),ratio:actual/(rr.length*(5/35))};}
fs.writeFileSync(path.join(DIR,'R09A_distance_summary.json'),JSON.stringify(distanceSummary,null,2));

// 分层摘要
const roleSummary=Object.fromEntries([...new Set(prePairs.map(p=>p.role))].sort((a,b)=>a-b).map(z=>[z,{roleName:roleName(z),action:actionOf(z),actionName:ACTNAME[actionOf(z)],...metricSummary('role_'+z)}]));
fs.writeFileSync(path.join(DIR,'R09A_role_summary.json'),JSON.stringify(roleSummary,null,2));
const actionSummary=Object.fromEntries([1,2,3,4,5].map(a=>[a,{actionName:ACTNAME[a],structuralNoSample:a===2,...metricSummary('action_'+a)}]));
fs.writeFileSync(path.join(DIR,'R09A_action_summary.json'),JSON.stringify(actionSummary,null,2));
const structureSummary=Object.fromEntries([30110,30020,20111,20201].map(s=>[s,{...metricSummary('structure_'+s)}]));
fs.writeFileSync(path.join(DIR,'R09A_structure_summary.json'),JSON.stringify(structureSummary,null,2));
const sourceSummary={D1:metricSummary('source_D1'),D2:metricSummary('source_D2')};
fs.writeFileSync(path.join(DIR,'R09A_source_summary.json'),JSON.stringify(sourceSummary,null,2));
function segSummary(recs){const comp=recs.filter(r=>r.comparable);const vals=comp.map(r=>r.correctedRoleEqualD);return{windows:recs.length,valid:recs.filter(r=>!r.empty).length,comparable:comp.length,meanD:mean(vals),pos:vals.filter(x=>x>1e-12).length,neg:vals.filter(x=>x<-1e-12).length,zero:vals.filter(x=>Math.abs(x)<=1e-12).length};}
const segmentSummary={all:segSummary(perwindow),early:segSummary(perwindow.filter(r=>r.segment==='early')),late:segSummary(perwindow.filter(r=>r.segment==='late'))};
fs.writeFileSync(path.join(DIR,'R09A_segment_summary.json'),JSON.stringify(segmentSummary,null,2));

// discrimination
const centerDiff=prePairs.filter(p=>p.centerDiff).length,centerSame=prePairs.length-centerDiff;
const discrimination={equalPairs:prePairs.length,centerDiff,centerSame,noDistinguishWindows:windows.filter(w=>{const sc=keyScores(w.issue);return !sc['main'];}).length};
fs.writeFileSync(path.join(DIR,'R09A_discrimination_summary.json'),JSON.stringify(discrimination,null,2));

// 区块 Bootstrap（修正得分）
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const metricKeys=['main','center4_all','center4_d1','center4_d2','center4_d3','dist_0_1','dist_0_2','dist_0_3','dist_1_2','dist_1_3','dist_2_3','action_1','action_2','action_3','action_4','action_5',...[...new Set(prePairs.map(p=>p.role))].sort((a,b)=>a-b).map(z=>'role_'+z),'structure_30110','structure_30020','structure_20111','structure_20201','source_D1','source_D2'];
function blockBootMulti(domain,blockLen=33,B=10000,seed=20261227){
  const rng=mulberry32(seed);const acc={};for(const k of metricKeys)acc[k]=[];const eff=[];let failed=0;
  const n=domain.length,bl=Math.min(blockLen,n);
  for(let b=0;b<B;b++){
    const sample=[];while(sample.length<n){const start=Math.floor(rng()*(n-bl+1));for(let i=0;i<bl&&sample.length<n;i++)sample.push(domain[start+i]);}
    const sel=sample.map(i=>windows[i]);
    const val={};for(const k of metricKeys)val[k]=[];
    for(const w of sel){const sc=keyScores(w.issue);if(!sc)continue;for(const k of metricKeys)if(sc[k])val[k].push(sc[k].corrected);}
    for(const k of metricKeys){if(val[k].length)acc[k].push(val[k].reduce((s,x)=>s+x,0)/val[k].length);else acc[k].push(null);}
    eff.push(sel.length);
  }
  function q(arr){const v=arr.filter(x=>x!==null).sort((a,b)=>a-b);if(!v.length)return null;return[v[Math.floor(0.025*v.length)],v[Math.floor(0.975*v.length)]];}
  const out={};for(const k of metricKeys){const v=acc[k].filter(x=>x!==null);out[k]={ci95:q(acc[k]),effectiveB:v.length,bootstrapMean:v.length?v.reduce((s,x)=>s+x,0)/v.length:null,pointEstimate:metricSummary(k).meanD};}
  return {metrics:out,B,seed,blockLen:bl,originalN:n,failed,effMin:Math.min(...eff),effMax:Math.max(...eff),effMean:eff.reduce((a,b)=>a+b,0)/eff.length};
}
const allIdx=windows.map((_,i)=>i);
const earlyIdx=windows.map((w,i)=>Number(w.issue)>=17001&&Number(w.issue)<=21150?i:-1).filter(i=>i>=0);
const lateIdx=windows.map((w,i)=>Number(w.issue)>=22001&&Number(w.issue)<=26147?i:-1).filter(i=>i>=0);
const block={all:blockBootMulti(allIdx),early:blockBootMulti(earlyIdx),late:blockBootMulti(lateIdx)};
fs.writeFileSync(path.join(DIR,'R09A_block_bootstrap.json'),JSON.stringify(block,null,2));

const inputAudit={windows:windows.length,valid:windows.filter(w=>w.rows.length).length,candidates:windows.reduce((s,w)=>s+w.rows.length,0),totalSlots,details:details.length,prePairs:prePairs.length,centerDiff,centerSame};
fs.writeFileSync(path.join(DIR,'R09A_input_audit.json'),JSON.stringify(inputAudit,null,2));
console.log('details',details.length,'pairs',prePairs.length,'centerDiff',centerDiff,'centerSame',centerSame);
console.log('main',JSON.stringify(pairSummary.main));
console.log('segment',JSON.stringify(segmentSummary));
console.log('case17001',JSON.stringify(c17001));
