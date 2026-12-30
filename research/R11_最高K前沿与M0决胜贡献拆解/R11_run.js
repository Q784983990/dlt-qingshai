// R11 最高K九码前沿与原始M0决胜的实际命中贡献拆解
const fs=require('fs');const path=require('path');
const DIR=__dirname;const ROOT=path.join(DIR,'..','DLT-V8.1-ChatGPT研究交接版');const NPY_DIR=path.join(DIR,'..','名额诊断_首轮','npy');const R01=path.join(DIR,'..','R01_平均覆盖对照研究','R01_perwindow.jsonl');const R10=path.join(DIR,'..','R10_第4位九码决胜与实际命中研究');
function fail(m){console.error('FAIL-FAST:',m);process.exit(1);}
function parseNpy(f){const buf=fs.readFileSync(path.join(NPY_DIR,f));const major=buf[6];let hl,off;if(major===1){hl=buf.readUInt16LE(8);off=10;}else if(major===2){hl=buf.readUInt32LE(8);off=12;}else if(major===3){hl=Number(buf.readBigUInt64LE(8));off=16;}const hs=buf.toString('utf8',off,off+hl).replace(/[\s\0]/g,'');const descr=/'descr':\s*'([^']+)'/.exec(hs)[1];const shape=JSON.parse('['+/'shape':\s*\(([^)]*)\)/.exec(hs)[1].split(',').filter(x=>x!=='').map(Number).join(',')+']');return{descr,shape,data:buf.subarray(off+hl)};}
function typed(d,data){if(d==='|u1')return new Uint8Array(data.buffer,data.byteOffset,data.byteLength);if(d==='|i1')return new Int8Array(data.buffer,data.byteOffset,data.byteLength);if(d==='<i2')return new Int16Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/2));if(d==='<i4')return new Int32Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/4));if(d==='<i8')return new BigInt64Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/8));if(d==='<f8')return new Float64Array(data.buffer,data.byteOffset,Math.floor(data.byteLength/8));throw new Error('descr');}
function decU5(data,n){const out=[];for(let i=0;i<n;i++){const s=data.subarray(i*20,i*20+20);let str='';for(let j=0;j<20;j+=4){const cp=s.readUInt32LE(j);if(cp===0)continue;str+=String.fromCodePoint(cp);}out.push(str);}return out;}
const npy={};for(const k of ['issue','ptr','nums','role','pos','band','structure','path']){const p=parseNpy(k+'.npy');npy[k]=k==='issue'?decU5(p.data,p.shape[0]):typed(p.descr,p.data);}
const replay=new Map();for(const line of fs.readFileSync(path.join(ROOT,'data','review_v8','replay.jsonl'),'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);replay.set(String(r.issue),r);}
const windows=[];for(let i=0;i<npy.issue.length;i++){const a=npy.ptr[i],b=npy.ptr[i+1];const rows=[];for(let r=a;r<b;r++)rows.push({nums:Array.from(npy.nums.subarray(r*5,r*5+5)),role:Array.from(npy.role.subarray(r*5,r*5+5))});windows.push({issue:npy.issue[i],structure:npy.structure[i],path:Array.from(npy.path.subarray(i*5,i*5+5)),pos:Array.from(npy.pos.subarray(i*35,i*35+35)),band:Array.from(npy.band.subarray(i*35,i*35+35)),rows});}
const winMap=new Map(windows.map(w=>[w.issue,w]));
const r01map=new Map();for(const line of fs.readFileSync(R01,'utf8').split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);r01map.set(r.issue,r);}
const frontier=fs.readFileSync(path.join(R10,'R10_frontier_reproduction.jsonl'),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);
const frontMap=new Map(frontier.map(f=>[f.issue,f]));

function Kpool(pool,rows){const s=new Set(pool);let c=0;for(const r of rows){let ok=true;for(const n of r.nums)if(!s.has(n)){ok=false;break;}if(ok)c++;}return c;}
function score(pool,pos){return pool.reduce((s,n)=>s+Math.pow(10,3-Math.abs(pos[n-1]-4)),0);}
function lex(a,b){for(let i=0;i<9;i++){if(a[i]!==b[i])return a[i]<b[i];}return false;}

const poolDetails=[];
const perwindow=[];
let totalPools=0,m0mism=0;
for(const w of windows){
  const seg=Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late';
  if(!w.rows.length){perwindow.push({issue:w.issue,segment:seg,empty:true,structure:w.structure,path:w.path,candidateCount:0,activeCount:0,Kmax:null,searchType:null,frontierSize:0,pools:[],m0:null,N:[0,0,0,0,0,0],B1:{mean:null,ge3:null,ge4:null,eq5:null},M0:{hit:null,ge3:null,ge4:null,eq5:null}});continue;}
  const f=frontMap.get(w.issue);if(!f)fail('缺前沿 '+w.issue);
  const active=new Set();for(const r of w.rows)for(const n of r.nums)active.add(n);
  const exactSearch=active.size<=13;
  const pools=f.frontier;
  for(const p of pools){const k=Kpool(p,w.rows);if(k!==f.m)fail('K不一致 '+w.issue);totalPools++;const hit=p.filter(n=>replay.get(w.issue).actual.map(Number).includes(n)).length;poolDetails.push({issue:w.issue,segment:seg,structure:w.structure,path:w.path,candidateCount:w.rows.length,activeCount:active.size,Kmax:f.m,searchType:exactSearch?'exact':'heuristic',frontierSize:pools.length,pool:p,hit,score:score(p,w.pos)});}
  // M0
  let best=null,bestSc=-Infinity;for(const p of pools){const s=score(p,w.pos);if(s>bestSc||(s===bestSc&&(best===null||lex(p,best)))){best=p;bestSc=s;}}
  if(best.join(',')!==r01map.get(w.issue).m0Pool.slice().sort((a,b)=>a-b).join(','))m0mism++;
  const N=[0,0,0,0,0,0];let sMean=0,s3=0,s4=0,s5=0;
  for(const p of pools){const h=p.filter(n=>replay.get(w.issue).actual.map(Number).includes(n)).length;N[h]++;sMean+=h;s3+=h>=3?1:0;s4+=h>=4?1:0;s5+=h===5?1:0;}
  const m0hit=best.filter(n=>replay.get(w.issue).actual.map(Number).includes(n)).length;
  perwindow.push({issue:w.issue,segment:seg,structure:w.structure,path:w.path,candidateCount:w.rows.length,activeCount:active.size,Kmax:f.m,searchType:exactSearch?'exact':'heuristic',frontierSize:pools.length,pools,m0:best,N,B1:{mean:sMean/pools.length,ge3:s3/pools.length,ge4:s4/pools.length,eq5:s5/pools.length},M0:{hit:m0hit,ge3:m0hit>=3?1:0,ge4:m0hit>=4?1:0,eq5:m0hit===5?1:0}});
}
if(totalPools!==33181)fail('总池不是33181: '+totalPools);
if(m0mism!==0)fail('M0不一致 '+m0mism);
if(perwindow.filter(p=>!p.empty).every(p=>p.frontierSize>1)&&perwindow.filter(p=>!p.empty).filter(p=>p.frontierSize===1).length!==0)fail('单池窗口应为0');
if(perwindow.filter(p=>!p.empty&&p.searchType==='exact').length!==15)fail('精确搜索不是15');
if(perwindow.filter(p=>!p.empty&&p.searchType==='heuristic').length!==1471)fail('启发式不是1471');
fs.writeFileSync(path.join(DIR,'R11_frontier_audit.jsonl'),perwindow.map(x=>JSON.stringify({issue:x.issue,segment:x.segment,structure:x.structure,path:x.path,candidateCount:x.candidateCount,activeCount:x.activeCount,Kmax:x.Kmax,searchType:x.searchType,frontierSize:x.frontierSize,m0:x.m0})).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R11_frontier_pool_details.jsonl'),poolDetails.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R11_perwindow.jsonl'),perwindow.map(x=>JSON.stringify(x)).join('\n')+'\n');

// B0
function C(n,r){if(r<0||r>n)return 0;let c=1;for(let i=1;i<=r;i++)c=c*(n-i+1)/i;return c;}
const B0dist=[0,1,2,3,4,5].map(k=>C(9,k)*C(26,5-k)/C(35,5));
const uniformReference={dist:B0dist,mean:B0dist.reduce((s,p,k)=>s+k*p,0),ge3:B0dist.slice(3).reduce((a,b)=>a+b,0),ge4:B0dist.slice(4).reduce((a,b)=>a+b,0),eq5:B0dist[5]};
fs.writeFileSync(path.join(DIR,'R11_uniform_reference.json'),JSON.stringify(uniformReference,null,2));

// B1/M0/贡献
const valid=perwindow.filter(p=>!p.empty);
function agg(field){const vals=valid.map(p=>p.B1[field]);return{sum:vals.reduce((s,x)=>s+x,0),mean:vals.reduce((s,x)=>s+x,0)/vals.length};}
const frontierReference={mean:agg('mean'),ge3:agg('ge3'),ge4:agg('ge4'),eq5:agg('eq5')};
fs.writeFileSync(path.join(DIR,'R11_frontier_reference.json'),JSON.stringify(frontierReference,null,2));
const m0Summary={mean:{sum:valid.reduce((s,p)=>s+p.M0.hit,0),mean:valid.reduce((s,p)=>s+p.M0.hit,0)/valid.length},ge3:{sum:valid.reduce((s,p)=>s+p.M0.ge3,0),mean:valid.reduce((s,p)=>s+p.M0.ge3,0)/valid.length},ge4:{sum:valid.reduce((s,p)=>s+p.M0.ge4,0),mean:valid.reduce((s,p)=>s+p.M0.ge4,0)/valid.length},eq5:{sum:valid.reduce((s,p)=>s+p.M0.eq5,0),mean:valid.reduce((s,p)=>s+p.M0.eq5,0)/valid.length}};
fs.writeFileSync(path.join(DIR,'R11_m0_summary.json'),JSON.stringify(m0Summary,null,2));

const contrib={};
for(const field of ['mean','ge3','ge4','eq5']){
  const m0key=field==='mean'?'hit':field;
  const total=valid.map(p=>p.M0[m0key]- (field==='mean'?uniformReference.mean:uniformReference[field]));
  const front=valid.map(p=>p.B1[field]- (field==='mean'?uniformReference.mean:uniformReference[field]));
  const dec=valid.map(p=>p.M0[m0key]-p.B1[field]);
  contrib[field]={R_total:{sum:total.reduce((s,x)=>s+x,0),mean:total.reduce((s,x)=>s+x,0)/valid.length},R_frontier:{sum:front.reduce((s,x)=>s+x,0),mean:front.reduce((s,x)=>s+x,0)/valid.length},R_decision:{sum:dec.reduce((s,x)=>s+x,0),mean:dec.reduce((s,x)=>s+x,0)/valid.length}};
}
for(const f of ['mean','ge3','ge4','eq5']){const a=contrib[f].R_total.sum,b=contrib[f].R_frontier.sum,c=contrib[f].R_decision.sum;if(Math.abs(a-(b+c))>1e-9)fail('贡献恒等式 '+f);}
fs.writeFileSync(path.join(DIR,'R11_contribution_decomposition.json'),JSON.stringify(contrib,null,2));

function segAgg(recs,field){const vals=recs.map(p=>{const m0key=field==='mean'?'hit':field;return{total:p.M0[m0key]-(field==='mean'?uniformReference.mean:uniformReference[field]),front:p.B1[field]-(field==='mean'?uniformReference.mean:uniformReference[field]),dec:p.M0[m0key]-p.B1[field]};});const m=a=>a.reduce((s,x)=>s+x,0)/a.length;return{valid:recs.length,R_total:m(vals.map(v=>v.total)),R_frontier:m(vals.map(v=>v.front)),R_decision:m(vals.map(v=>v.dec))};}
const segmentSummary={all:Object.fromEntries(['mean','ge3','ge4','eq5'].map(f=>[f,segAgg(valid,f)])),early:Object.fromEntries(['mean','ge3','ge4','eq5'].map(f=>[f,segAgg(valid.filter(p=>p.segment==='early'),f)])),late:Object.fromEntries(['mean','ge3','ge4','eq5'].map(f=>[f,segAgg(valid.filter(p=>p.segment==='late'),f)]))};
fs.writeFileSync(path.join(DIR,'R11_segment_summary.json'),JSON.stringify(segmentSummary,null,2));

// 高命中机会
function classify(p,k){const has=p.pools.some(pool=>{const h=pool.filter(n=>replay.get(p.issue).actual.map(Number).includes(n)).length;return h>=k;});const all=p.pools.every(pool=>{const h=pool.filter(n=>replay.get(p.issue).actual.map(Number).includes(n)).length;return h>=k;});const m0=p.M0.ge3;if(k===4){if(!has)return'G40';if(all)return'G43';return m0?'G42':'G41';}else{if(!has)return'G50';if(all)return'G53';return m0?'G52':'G51';}}
const highhit={ge4:{G40:0,G41:0,G42:0,G43:0},eq5:{G50:0,G51:0,G52:0,G53:0}};for(const p of valid){highhit.ge4[classify(p,4)]++;highhit.eq5[classify(p,5)]++;}
fs.writeFileSync(path.join(DIR,'R11_highhit_opportunity.json'),JSON.stringify(highhit,null,2));

// 全中机会
const fullhit=valid.filter(p=>p.N[5]>0).map(p=>{const actual=replay.get(p.issue).actual.map(Number);const fullPools=p.pools.filter(pool=>pool.filter(n=>actual.includes(n)).length===5);return{issue:p.issue,segment:p.segment,structure:p.structure,path:p.path,candidateCount:p.candidateCount,activeCount:p.activeCount,Kmax:p.Kmax,searchType:p.searchType,frontierSize:p.frontierSize,actual,m0Pool:p.m0,m0Hit:p.M0.hit,N5:p.N[5],B1_5:p.B1.eq5,fullHitPools:fullPools,m0Missing:actual.filter(n=>!p.m0.includes(n)),m0Extra:p.m0.filter(n=>!actual.includes(n)),diffCounts:fullPools.map(fp=>({diff:fp.filter(n=>!p.m0.includes(n)).length,score:score(fp,windows.find(w=>w.issue===p.issue).pos),m0Score:score(p.m0,windows.find(w=>w.issue===p.issue).pos)}))};});
fs.writeFileSync(path.join(DIR,'R11_fullhit_cases.json'),JSON.stringify(fullhit,null,2));

// 条件分布（Poisson-binomial）
function poissonBinomial(probs){let dp=[1];for(const p of probs){const nd=new Array(dp.length+1).fill(0);for(let k=0;k<dp.length;k++){nd[k]+=(1-p)*dp[k];nd[k+1]+=p*dp[k];}dp=nd;}return dp;}
function quantile(d,q){let tot=d.reduce((a,b)=>a+b,0),cum=0;for(let k=0;k<d.length;k++){cum+=d[k];if(cum/tot>=q)return k;}return d.length-1;}
const conditional={};
for(const seg of ['all','early','late']){const recs=seg==='all'?valid:valid.filter(p=>p.segment===seg);const out={};for(const f of ['ge3','ge4','eq5']){const probs=recs.map(p=>p.B1[f]);const dp=poissonBinomial(probs);const actual=recs.reduce((s,p)=>s+p.M0[f],0);out[f]={expected:probs.reduce((s,x)=>s+x,0),variance:probs.reduce((s,x)=>s+x*(1-x),0),ci95:[quantile(dp,0.025),quantile(dp,0.975)],actual,upperTail:dp.slice(actual).reduce((a,b)=>a+b,0),lowerTail:dp.slice(0,actual+1).reduce((a,b)=>a+b,0)};}conditional[seg]=out;}
fs.writeFileSync(path.join(DIR,'R11_conditional_distribution.json'),JSON.stringify(conditional,null,2));

// 区块 Bootstrap（三项贡献，同一次抽样）
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function boot(domain,field){const rng=mulberry32(20261227);const acc={total:[],front:[],dec:[]};const eff=[];let failed=0;const n=domain.length,bl=Math.min(33,n);for(let b=0;b<10000;b++){const sample=[];while(sample.length<n){const st=Math.floor(rng()*(n-bl+1));for(let i=0;i<bl&&sample.length<n;i++)sample.push(domain[st+i]);}const sel=sample.map(i=>perwindow[i]).filter(p=>!p.empty);eff.push(sel.length);if(!sel.length){failed++;continue;}const m0key=field==='mean'?'hit':field;const vals=sel.map(p=>({total:p.M0[m0key]-(field==='mean'?uniformReference.mean:uniformReference[field]),front:p.B1[field]-(field==='mean'?uniformReference.mean:uniformReference[field]),dec:p.M0[m0key]-p.B1[field]}));const m=a=>a.reduce((s,x)=>s+x,0)/a.length;acc.total.push(m(vals.map(v=>v.total)));acc.front.push(m(vals.map(v=>v.front)));acc.dec.push(m(vals.map(v=>v.dec)));}function q(a){const v=a.sort((x,y)=>x-y);return[v[Math.floor(0.025*v.length)],v[Math.floor(0.975*v.length)]];}const pt=(()=>{const sel=domain.map(i=>perwindow[i]).filter(p=>!p.empty);const m0key=field==='mean'?'hit':field;const vals=sel.map(p=>({total:p.M0[m0key]-(field==='mean'?uniformReference.mean:uniformReference[field]),front:p.B1[field]-(field==='mean'?uniformReference.mean:uniformReference[field]),dec:p.M0[m0key]-p.B1[field]}));const m=a=>a.reduce((s,x)=>s+x,0)/a.length;return{total:m(vals.map(v=>v.total)),front:m(vals.map(v=>v.front)),dec:m(vals.map(v=>v.dec))};})();return{pointEstimate:pt,R_total:{ci95:q(acc.total)},R_frontier:{ci95:q(acc.front)},R_decision:{ci95:q(acc.dec)},effectiveB:acc.total.length,failed,effMin:eff.length?Math.min(...eff):null,effMax:eff.length?Math.max(...eff):null,effMean:eff.length?eff.reduce((s,x)=>s+x,0)/eff.length:null,B:10000,seed:20261227,blockLen:bl};}
const allIdx=perwindow.map((_,i)=>i),earlyIdx=perwindow.map((p,i)=>p.segment==='early'?i:-1).filter(i=>i>=0),lateIdx=perwindow.map((p,i)=>p.segment==='late'?i:-1).filter(i=>i>=0);
const block={};for(const seg of ['all','early','late']){const dom=seg==='all'?allIdx:seg==='early'?earlyIdx:lateIdx;block[seg]={};for(const f of ['mean','ge3','ge4','eq5'])block[seg][f]=boot(dom,f);}
fs.writeFileSync(path.join(DIR,'R11_block_bootstrap.json'),JSON.stringify(block,null,2));

// 分层
const strata={structure:Object.fromEntries([30110,30020,20111,20201].map(s=>{const recs=valid.filter(p=>p.structure===s);return[s,{windows:recs.length,pools:recs.reduce((x,p)=>x+p.frontierSize,0),meanFrontier:recs.reduce((x,p)=>x+p.frontierSize,0)/recs.length,B0:uniformReference.mean,B1:recs.reduce((x,p)=>x+p.B1.mean,0)/recs.length,M0:recs.reduce((x,p)=>x+p.M0.hit,0)/recs.length,ge4:recs.reduce((x,p)=>x+p.M0.ge4,0),eq5:recs.reduce((x,p)=>x+p.M0.eq5,0),hasGe4:recs.filter(p=>p.pools.some(pool=>pool.filter(n=>replay.get(p.issue).actual.map(Number).includes(n)).length>=4)).length}];})),search:Object.fromEntries(['exact','heuristic'].map(s=>{const recs=valid.filter(p=>p.searchType===s);return[s,{windows:recs.length,pools:recs.reduce((x,p)=>x+p.frontierSize,0),B0:uniformReference.mean,B1:recs.length?recs.reduce((x,p)=>x+p.B1.mean,0)/recs.length:null,M0:recs.length?recs.reduce((x,p)=>x+p.M0.hit,0)/recs.length:null,ge4:recs.reduce((x,p)=>x+p.M0.ge4,0),eq5:recs.reduce((x,p)=>x+p.M0.eq5,0)}];})),frontierSize:Object.fromEntries([[2,5],[6,10],[11,20],[21,50],[51,10000]].map(([a,b])=>{const recs=valid.filter(p=>p.frontierSize>=a&&p.frontierSize<=b);return[`${a}-${b===10000?'+':b}`,{windows:recs.length,pools:recs.reduce((x,p)=>x+p.frontierSize,0),B0:uniformReference.mean,B1:recs.length?recs.reduce((x,p)=>x+p.B1.mean,0)/recs.length:null,M0:recs.length?recs.reduce((x,p)=>x+p.M0.hit,0)/recs.length:null,ge4:recs.reduce((x,p)=>x+p.M0.ge4,0),eq5:recs.reduce((x,p)=>x+p.M0.eq5,0)}];}))};
fs.writeFileSync(path.join(DIR,'R11_strata_summary.json'),JSON.stringify(strata,null,2));
fs.writeFileSync(path.join(DIR,'R11_input_audit.json'),JSON.stringify({windows:windows.length,valid:valid.length,totalPools,uniformReference,m0mism},null,2));
console.log('totalPools',totalPools,'m0mism',m0mism,'exact',perwindow.filter(p=>!p.empty&&p.searchType==='exact').length,'heuristic',perwindow.filter(p=>!p.empty&&p.searchType==='heuristic').length);
console.log('contrib',JSON.stringify(contrib));
console.log('highhit',JSON.stringify(highhit),'fullhit windows',fullhit.length);
