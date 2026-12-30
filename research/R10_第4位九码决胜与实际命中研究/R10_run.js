// R10 第4位九码决胜与实际命中研究
const fs=require('fs');const path=require('path');
const DIR=__dirname;const ROOT=path.join(DIR,'..','DLT-V8.1-ChatGPT研究交接版');const NPY_DIR=path.join(DIR,'..','名额诊断_首轮','npy');const R01=path.join(DIR,'..','R01_平均覆盖对照研究','R01_perwindow.jsonl');const R09A1=path.join(DIR,'..','R09-A.1_分段统计与独立验收最终补正');
function fail(m){console.error('FAIL-FAST:',m);process.exit(1);}
const BAND=['热','偏上','均','偏下','冷'];const ACT=[[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
function roleName(z){const o=Math.floor(z/5),n=z%5;return `${String(z).padStart(2,'0')} ${BAND[o]}→${BAND[n]}`;}
function L(pos){return Math.abs(pos-4);}
function parseNpy(f){const buf=fs.readFileSync(path.join(NPY_DIR,f));const major=buf[6];let hl,off;if(major===1){hl=buf.readUInt16LE(8);off=10;}else if(major===2){hl=buf.readUInt32LE(8);off=12;}else if(major===3){hl=Number(buf.readBigUInt64LE(8));off=16;}const hs=buf.toString('utf8',off,off+hl).replace(/[\s\0]/g,'');const descr=/'descr':\s*'([^']+)'/.exec(hs)[1];const shape=JSON.parse('['+/'shape':\s*\(([^)]*)\)/.exec(hs)[1].split(',').filter(x=>x!=='').map(Number).join(',')+']');return{descr,shape,data:buf.subarray(off+hl)};}
function typed(d,data){if(d==='|u1')return new Uint8Array(data.buffer,data.byteOffset,data.byteLength);if(d==='|i1')return new Int8Array(data.buffer,data.byteOffset,data.byteLength);if(d==='<i2')return new Int16Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/2));if(d==='<i4')return new Int32Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/4));if(d==='<i8')return new BigInt64Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/8));if(d==='<f8')return new Float64Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/8));throw new Error('descr');}
function decU5(data,n){const out=[];for(let i=0;i<n;i++){const s=data.subarray(i*20,i*20+20);let str='';for(let j=0;j<20;j+=4){const cp=s.readUInt32LE(j);if(cp===0)continue;str+=String.fromCodePoint(cp);}out.push(str);}return out;}
const npy={};for(const k of ['issue','ptr','nums','role','pos','band','structure','path']){const p=parseNpy(k+'.npy');npy[k]=k==='issue'?decU5(p.data,p.shape[0]):typed(p.descr,p.data);}
const replay=new Map();for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);replay.set(String(r.issue),r);}
const windows=[];for(let i=0;i<npy.issue.length;i++){const a=npy.ptr[i],b=npy.ptr[i+1];const rows=[];for(let r=a;r<b;r++)rows.push({nums:Array.from(npy.nums.subarray(r*5,r*5+5)),role:Array.from(npy.role.subarray(r*5,r*5+5))});windows.push({issue:npy.issue[i],structure:npy.structure[i],path:Array.from(npy.path.subarray(i*5,i*5+5)),pos:Array.from(npy.pos.subarray(i*35,i*35+35)),band:Array.from(npy.band.subarray(i*35,i*35+35)),rows});}
const r01map=new Map();for(const line of fs.readFileSync(R01,'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);r01map.set(r.issue,r);}

// optpath（复刻 R01_run.js）
function keyOf(a){return a.join(',');}function lexLess(a,b){for(let i=0;i<Math.min(a.length,b.length);i++){if(a[i]!==b[i])return a[i]<b[i];}return a.length<b.length;}
function* combos(arr,k){const n=arr.length,idx=Array.from({length:k},(_,i)=>i);while(true){yield idx.map(i=>arr[i]);let i=k-1;while(i>=0&&idx[i]===n-k+i)i--;if(i<0)return;idx[i]++;for(let j=i+1;j<k;j++)idx[j]=idx[j-1]+1;}}
function rankValue(pos){return Math.pow(10,3-Math.abs((pos-1)-3));}
function buildSolver(w){const rows0=w.rows.map(r=>r.nums.map(n=>n-1).sort((a,b)=>a-b));const cand=new Set(rows0.map(r=>keyOf(r)));const rank=new Array(35);for(let n=0;n<35;n++)rank[n]=rankValue(w.pos[n]);const active=[...new Set(rows0.flat())].sort((a,b)=>a-b);const memo=new Map();function score(s){const k=keyOf(s);if(memo.has(k))return memo.get(k);let c=0;for(const t of combos(s,5))if(cand.has(keyOf(t)))c++;memo.set(k,c);return c;}function better(q,cur){const sq=score(q),sc=score(cur);if(sq!==sc)return sq>sc;return lexLess(q,cur);}return{rows0,cand,rank,active,score,better,memo};}
function optpath(w){const S=buildSolver(w);const{active,score}=S;if(active.length===9){const p=[...active].sort((a,b)=>a-b);return{m:score(p),frontier:[p]};}if(active.length<=13){let m=-1,frontier=[];for(const s of combos(active,9)){const sc=score(s);if(sc>m){m=sc;frontier=[s];}else if(sc===m)frontier.push(s);}return{m,frontier};}const cc=S.rows0;const pval=cc.map(r=>r.reduce((a,n)=>a+S.rank[n],0));const seeds=new Set();for(const x of active){const wh=[];for(let i=0;i<cc.length;i++)if(cc[i].includes(x))wh.push(i);seeds.add(wh[0]);let bi=wh[0],bp=pval[wh[0]];for(const i of wh)if(pval[i]>bp){bi=i;bp=pval[i];}seeds.add(bi);}const visitedSet=new Set();for(const j of [...seeds].sort((a,b)=>a-b)){let s=[...cc[j]].sort((a,b)=>a-b);while(s.length<9){let bestQ=null;for(const x of active){if(s.includes(x))continue;const q=[...s,x].sort((a,b)=>a-b);if(bestQ===null||S.better(q,bestQ))bestQ=q;}s=bestQ;}while(true){const sk=keyOf(s);if(visitedSet.has(sk))break;visitedSet.add(sk);const others=active.filter(x=>!s.includes(x));let bestQ=null;for(let jj=0;jj<9;jj++)for(const x of others){const q=s.slice();q[jj]=x;q.sort((a,b)=>a-b);if(bestQ===null||S.better(q,bestQ))bestQ=q;}if(S.better(bestQ,s))s=bestQ;else break;}}const visited=[...visitedSet].map(k=>k.split(',').map(Number));let m=-1;for(const p of visited){const sc=score(p);if(sc>m)m=sc;}return{m,frontier:visited.filter(p=>score(p)===m)};}
function centerScore(p,rank){return p.reduce((a,n)=>a+rank[n],0);}

// 恢复前沿与 M0
const frontierByIssue=new Map();
let mism=0;
for(const w of windows){if(!w.rows.length)continue;const res=optpath(w);const S=buildSolver(w);let best=null,bestSc=-Infinity;for(const p of res.frontier){const sc=centerScore(p,S.rank);if(sc>bestSc||(sc===bestSc&&(best===null||lexLess(p,best)))){best=p;bestSc=sc;}}const m0=best.map(n=>n+1).sort((a,b)=>a-b);const r1=r01map.get(w.issue);if(keyOf(m0)!==keyOf(r1.m0Pool.slice().sort((a,b)=>a-b)))mism++;frontierByIssue.set(w.issue,{frontier:res.frontier.map(p=>p.map(n=>n+1).sort((a,b)=>a-b)),m:res.m,m0});}
if(mism!==0)fail('M0不一致 '+mism);
fs.writeFileSync(path.join(DIR,'R10_frontier_reproduction.jsonl'),[...frontierByIssue.entries()].map(([issue,o])=>JSON.stringify({issue,m:o.m,m0:o.m0,frontierDedup:o.frontier.length,frontier:o.frontier})).join('\n')+'\n');

// 严格第4位号码对（来自 R09A1 pre-draw）
const prePairs=fs.readFileSync(path.join(R09A1,'R09A1_pre_draw_pairs.jsonl'),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);
const strictPairs=prePairs.filter(p=>(p.LA===0&&p.LB>0)||(p.LB===0&&p.LA>0));
if(strictPairs.length!==14997)fail('严格对不是14997: '+strictPairs.length);
fs.writeFileSync(path.join(DIR,'R10_pre_draw_eligibility.jsonl'),strictPairs.map(x=>JSON.stringify(x)).join('\n')+'\n');

// 单号码替换机会与池对
const opportunity=[];
const poolPairs=[];
const seenPoolPair=new Set();
for(const p of strictPairs){
  const a=p.LA===0?p.numA:p.numB, b=p.LA===0?p.numB:p.numA;
  const o=frontierByIssue.get(p.issue);if(!o)continue;
  const m0Set=new Set(o.m0);
  const inA=m0Set.has(a), inB=m0Set.has(b);
  let pc=null,po=null,type=null;
  if(inA&&!inB){pc=o.m0;po=o.m0.filter(n=>n!==a).concat(b).sort((x,y)=>x-y);type='A';}
  else if(inB&&!inA){po=o.m0;pc=o.m0.filter(n=>n!==b).concat(a).sort((x,y)=>x-y);type='B';}
  else {continue;}
  const pcKey=keyOf(pc),poKey=keyOf(po);
  if(!o.frontier.some(f=>keyOf(f)===pcKey)||!o.frontier.some(f=>keyOf(f)===poKey))continue;
  opportunity.push({issue:p.issue,segment:Number(p.issue)>=17001&&Number(p.issue)<=21150?'early':'late',structure:p.structure,role:p.role,roleName:roleName(p.role),center4Number:a,otherNumber:b,posA:p.posA,posB:p.posB,participationA:p.participationA,participationB:p.participationB,type,poolCenter4:pc,poolOther:po,Kmax:o.m,frontierSize:o.frontier.length});
  const pk=`${p.issue}|${pcKey}|${poKey}`;
  if(!seenPoolPair.has(pk)){seenPoolPair.add(pk);poolPairs.push({issue:p.issue,segment:Number(p.issue)>=17001&&Number(p.issue)<=21150?'early':'late',structure:p.structure,center4Number:a,otherNumber:b,roleList:[p.role],poolCenter4:pc,poolOther:po,Kmax:o.m,frontierSize:o.frontier.length,posA:p.posA,posB:p.posB});}
}
fs.writeFileSync(path.join(DIR,'R10_pool_pairs.jsonl'),poolPairs.map(x=>JSON.stringify(x)).join('\n')+'\n');

// 机会统计
const strictIssueSet=new Set(strictPairs.map(p=>p.issue));
const oppIssueSet=new Set(poolPairs.map(p=>p.issue));
const opportunitySummary={all:{windows:1490,valid:1486,eligibleWindows:strictIssueSet.size,frontierSingle:0,frontierMulti:0,oppPairCandidates:strictPairs.length,replacementPairs:opportunity.length,strictPoolPairs:poolPairs.length,opportunityWindows:oppIssueSet.size,noOpportunityWindows:1486-oppIssueSet.size,coverage:oppIssueSet.size/1486}};
fs.writeFileSync(path.join(DIR,'R10_opportunity_summary.json'),JSON.stringify(opportunitySummary,null,2));

// 实际命中评价（去重池对）
const evaluated=[];
for(const p of poolPairs){
  const actual=replay.get(p.issue).actual.map(Number);
  const pcSet=new Set(p.poolCenter4),poSet=new Set(p.poolOther);
  const common8=p.poolCenter4.filter(n=>p.poolOther.includes(n));
  const Q=common8.filter(n=>actual.includes(n)).length;
  const Ya=actual.includes(p.center4Number)?1:0,Yb=actual.includes(p.otherNumber)?1:0;
  const Yc=Q+Ya,Yo=Q+Yb;
  const Dmean=Yc-Yo,D3=(Yc>=3?1:0)-(Yo>=3?1:0),D4=(Yc>=4?1:0)-(Yo>=4?1:0),D5=(Yc===5?1:0)-(Yo===5?1:0);
  if(Dmean!==Ya-Yb||D3!==(Q===2?Ya-Yb:0)||D4!==(Q===3?Ya-Yb:0)||D5!==(Q===4?Ya-Yb:0))fail('恒等式失败 '+p.issue);
  evaluated.push({issue:p.issue,segment:p.segment,structure:p.structure,roleList:p.roleList,center4Number:p.center4Number,otherNumber:p.otherNumber,posA:p.posA,posB:p.posB,common8,actual,Q,Ya,Yb,Yc,Yo,Dmean,D3,D4,D5,Kmax:p.Kmax,frontierSize:p.frontierSize,poolCenter4:p.poolCenter4,poolOther:p.poolOther});
}
fs.writeFileSync(path.join(DIR,'R10_evaluated_pairs.jsonl'),evaluated.map(x=>JSON.stringify(x)).join('\n')+'\n');

// 主汇总
function mainAgg(recs,field){const comp=recs;const byIssue=new Map();for(const r of comp){if(!byIssue.has(r.issue))byIssue.set(r.issue,[]);byIssue.get(r.issue).push(r[field]);}const Dt=[...byIssue.values()].map(a=>a.reduce((s,x)=>s+x,0)/a.length);const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;return{poolPairs:comp.length,windows:byIssue.size,meanD:mean(Dt),pairMean:mean(comp.map(r=>r[field])),pos:Dt.filter(x=>x>0).length,neg:Dt.filter(x=>x<0).length,zero:Dt.filter(x=>x===0).length};}
const mainSummary={Dmean:mainAgg(evaluated,'Dmean'),D3:mainAgg(evaluated,'D3'),D4:mainAgg(evaluated,'D4'),D5:mainAgg(evaluated,'D5')};
fs.writeFileSync(path.join(DIR,'R10_main_summary.json'),JSON.stringify(mainSummary,null,2));
function segSummary(recs,field){const byIssue=new Map();for(const r of recs){if(!byIssue.has(r.issue))byIssue.set(r.issue,[]);byIssue.get(r.issue).push(r[field]);}const Dt=[...byIssue.values()].map(a=>a.reduce((s,x)=>s+x,0)/a.length);const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;return{poolPairs:recs.length,windows:byIssue.size,meanD:mean(Dt)};}
const segmentSummary={};for(const seg of ['all','early','late']){const recs=seg==='all'?evaluated:evaluated.filter(r=>r.segment===seg);segmentSummary[seg]={Dmean:segSummary(recs,'Dmean'),D3:segSummary(recs,'D3'),D4:segSummary(recs,'D4'),D5:segSummary(recs,'D5')};}
fs.writeFileSync(path.join(DIR,'R10_segment_summary.json'),JSON.stringify(segmentSummary,null,2));

// 高命中案例
const highhit=evaluated.filter(r=>r.D3!==0||r.D4!==0||r.D5!==0);
fs.writeFileSync(path.join(DIR,'R10_highhit_cases.json'),JSON.stringify(highhit,null,2));
const threshold={D3:{cOnly:highhit.filter(r=>r.D3===1).length,oOnly:highhit.filter(r=>r.D3===-1).length},D4:{cOnly:highhit.filter(r=>r.D4===1).length,oOnly:highhit.filter(r=>r.D4===-1).length},D5:{cOnly:highhit.filter(r=>r.D5===1).length,oOnly:highhit.filter(r=>r.D5===-1).length}};
fs.writeFileSync(path.join(DIR,'R10_threshold_decomposition.json'),JSON.stringify(threshold,null,2));

// 随机参考
function C(n,r){if(r<0||r>n)return 0;let c=1;for(let i=1;i<=r;i++)c=c*(n-i+1)/i;return c;}
const randomReference={mean:9*5/35,ge3:[3,4,5].map(k=>C(9,k)*C(26,5-k)/C(35,5)),gain:Object.fromEntries([3,4,5].map(k=>[k,C(8,k-1)*C(25,5-k)/C(35,5)]))};
fs.writeFileSync(path.join(DIR,'R10_random_reference.json'),JSON.stringify(randomReference,null,2));

// 区块 Bootstrap
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const perwindow=[];for(const w of windows){const seg=Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late';const recs=evaluated.filter(r=>r.issue===w.issue);perwindow.push({issue:w.issue,segment:seg,empty:!w.rows.length,comparable:recs.length>0,Dmean:recs.length?recs.reduce((s,r)=>s+r.Dmean,0)/recs.length:null,D3:recs.length?recs.reduce((s,r)=>s+r.D3,0)/recs.length:null,D4:recs.length?recs.reduce((s,r)=>s+r.D4,0)/recs.length:null,D5:recs.length?recs.reduce((s,r)=>s+r.D5,0)/recs.length:null});}
fs.writeFileSync(path.join(DIR,'R10_perwindow.jsonl'),perwindow.map(x=>JSON.stringify(x)).join('\n')+'\n');
function boot(domain,field){const rng=mulberry32(20261227);const vals=[],eff=[];let failed=0;const n=domain.length,bl=Math.min(33,n);for(let b=0;b<10000;b++){const sample=[];while(sample.length<n){const st=Math.floor(rng()*(n-bl+1));for(let i=0;i<bl&&sample.length<n;i++)sample.push(domain[st+i]);}const v=sample.map(i=>perwindow[i][field]).filter(x=>x!==null);eff.push(v.length);if(v.length)vals.push(v.reduce((s,x)=>s+x,0)/v.length);else{vals.push(null);failed++;}}const vv=vals.filter(x=>x!==null).sort((a,b)=>a-b);const pt=(()=>{const a=domain.map(i=>perwindow[i][field]).filter(x=>x!==null);return a.length?a.reduce((s,x)=>s+x,0)/a.length:null;})();return{pointEstimate:pt,bootstrapMean:vv.length?vv.reduce((s,x)=>s+x,0)/vv.length:null,ci95:vv.length?[vv[Math.floor(0.025*vv.length)],vv[Math.floor(0.975*vv.length)]]:null,effectiveB:vv.length,failed,effMin:eff.length?Math.min(...eff):null,effMax:eff.length?Math.max(...eff):null,effMean:eff.length?eff.reduce((s,x)=>s+x,0)/eff.length:null,B:10000,seed:20261227,blockLen:bl};}
const allIdx=perwindow.map((_,i)=>i),earlyIdx=perwindow.map((w,i)=>w.segment==='early'?i:-1).filter(i=>i>=0),lateIdx=perwindow.map((w,i)=>w.segment==='late'?i:-1).filter(i=>i>=0);
const block={};for(const seg of ['all','early','late']){const dom=seg==='all'?allIdx:seg==='early'?earlyIdx:lateIdx;block[seg]={};for(const f of ['Dmean','D3','D4','D5'])block[seg][f]=boot(dom,f);}
fs.writeFileSync(path.join(DIR,'R10_block_bootstrap.json'),JSON.stringify(block,null,2));

// 分层
const strata={distance:Object.fromEntries([1,2,3].map(d=>{const recs=evaluated.filter(r=>Math.abs(r.posA-4)===d||Math.abs(r.posB-4)===d);return[d,{poolPairs:recs.length,windows:new Set(recs.map(r=>r.issue)).size,meanD:mainAgg(recs,'Dmean').meanD,D4mean:mainAgg(recs,'D4').meanD}];})),structure:Object.fromEntries([30110,30020,20111,20201].map(s=>{const recs=evaluated.filter(r=>r.structure===s);return[s,{poolPairs:recs.length,windows:new Set(recs.map(r=>r.issue)).size,meanD:mainAgg(recs,'Dmean').meanD,D4mean:mainAgg(recs,'D4').meanD}];}))};
fs.writeFileSync(path.join(DIR,'R10_strata_summary.json'),JSON.stringify(strata,null,2));
fs.writeFileSync(path.join(DIR,'R10_input_audit.json'),JSON.stringify({windows:windows.length,valid:windows.filter(w=>w.rows.length).length,strictPairs:strictPairs.length,poolPairs:poolPairs.length,opportunityWindows:oppIssueSet.size},null,2));
console.log('strict',strictPairs.length,'poolPairs',poolPairs.length,'oppWindows',oppIssueSet.size,'M0mismatch',mism);
console.log('main',JSON.stringify(mainSummary));
