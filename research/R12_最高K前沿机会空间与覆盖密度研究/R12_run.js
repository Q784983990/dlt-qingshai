// R12 最高K前沿机会空间与覆盖密度研究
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
const frontier=fs.readFileSync(path.join(R10,'R10_frontier_reproduction.jsonl'),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);const frontMap=new Map(frontier.map(f=>[f.issue,f]));

// 组合排序
const C=[];
for(let n=0;n<=35;n++){C[n]=[];for(let k=0;k<=5;k++){if(k>n){C[n][k]=0;continue;}let v=1;for(let i=1;i<=k;i++)v=v*(n-i+1)/i;C[n][k]=v;}}
function rank5(a){a.sort((x,y)=>x-y);let r=0;for(let i=0;i<5;i++){const x=a[i];for(let j=(i===0?0:a[i-1]+1);j<x;j++)r+=C[34-j][4-i];}return r;}
function unrank5(r){const a=[];let prev=-1;for(let i=0;i<5;i++){let x=prev+1;while(C[34-x][4-i]<=r){r-=C[34-x][4-i];x++;}a.push(x);prev=x;}return a;}

const N=324632,b4=3402/N,b5=126/N;
const coverage=[],oppSpace=[],perwindow=[];
let totalPools=0;
for(const w of windows){
  const seg=Number(w.issue)>=17001&&Number(w.issue)<=21150?'early':'late';
  if(!w.rows.length){perwindow.push({issue:w.issue,segment:seg,empty:true,structure:w.structure});continue;}
  const f=frontMap.get(w.issue);const pools=f.frontier;totalPools+=pools.length;
  const J4=new Uint32Array(N),J5=new Uint32Array(N);
  for(const pool of pools){
    const p=pool.map(n=>n-1);
    for(let a=0;a<9;a++)for(let b=a+1;b<9;b++)for(let c=b+1;c<9;c++)for(let d=c+1;d<9;d++)for(let e=d+1;e<9;e++){const r=rank5([p[a],p[b],p[c],p[d],p[e]]);J4[r]++;J5[r]++;}
    for(let a=0;a<9;a++)for(let b=a+1;b<9;b++)for(let c=b+1;c<9;c++)for(let d=c+1;d<9;d++)for(let x=0;x<35;x++){if(p.includes(x))continue;const r=rank5([p[a],p[b],p[c],p[d],x]);J4[r]++;}
  }
  const H4=new Map(),H5=new Map();
  for(let r=0;r<N;r++){H4.set(J4[r],(H4.get(J4[r])||0)+1);H5.set(J5[r],(H5.get(J5[r])||0)+1);}
  const sum4=[...H4.entries()].reduce((s,[j,c])=>s+j*c,0),sum5=[...H5.entries()].reduce((s,[j,c])=>s+j*c,0);
  if([...H4.values()].reduce((a,b)=>a+b,0)!==N||[...H5.values()].reduce((a,b)=>a+b,0)!==N)fail('H和 '+w.issue);
  if(sum4!==3402*pools.length||sum5!==126*pools.length)fail('H重数 '+w.issue);
  const L4=N-(H4.get(0)||0),q4=L4/N;const d4num=[...H4.entries()].filter(([j])=>j>0).reduce((s,[j,c])=>s+j*c,0);const d4=d4num/(pools.length*L4);
  const L5=N-(H5.get(0)||0),q5=L5/N;const d5num=[...H5.entries()].filter(([j])=>j>0).reduce((s,[j,c])=>s+j*c,0);const d5=d5num/(pools.length*L5);
  if(Math.abs(q4*d4-b4)>1e-9||Math.abs(q5*d5-b5)>1e-9)fail('q*d '+w.issue);
  const actual=replay.get(w.issue).actual.map(Number);const ar=rank5(actual.map(n=>n-1));const j4=J4[ar],j5=J5[ar];const I4=j4>0?1:0,I5=j5>0?1:0;const s4=j4/pools.length,s5=j5/pools.length;
  const m0=r01map.get(w.issue).m0Pool;const m0hit=m0.filter(n=>actual.includes(n)).length;const Y4=m0hit>=4?1:0,Y5=m0hit===5?1:0;
  const Rtotal4=Y4-b4,Ropp4=d4*(I4-q4),Rden4=I4*(s4-d4),Rdec4=Y4-s4;
  const Rtotal5=Y5-b5,Ropp5=d5*(I5-q5),Rden5=I5*(s5-d5),Rdec5=Y5-s5;
  if(Math.abs(Rtotal4-(Ropp4+Rden4+Rdec4))>1e-9||Math.abs(Rtotal5-(Ropp5+Rden5+Rdec5))>1e-9)fail('贡献恒等式 '+w.issue);
  coverage.push({issue:w.issue,segment:seg,structure:w.structure,frontierSize:pools.length,H4:Object.fromEntries(H4),H5:Object.fromEntries(H5)});
  oppSpace.push({issue:w.issue,segment:seg,structure:w.structure,frontierSize:pools.length,L4,q4,d4,L5,q5,d5,J4:j4,J5:j5,s4,s5,I4,I5});
  perwindow.push({issue:w.issue,segment:seg,structure:w.structure,candidateCount:w.rows.length,activeCount:new Set(w.rows.flatMap(r=>r.nums)).size,Kmax:f.m,searchType:new Set(w.rows.flatMap(r=>r.nums)).size<=13?'exact':'heuristic',frontierSize:pools.length,m0,m0hit,Y4,Y5,j4,j5,s4,s5,I4,I5,q4,q5,d4,d5,L4,L5,R_total4:Rtotal4,R_opportunity4:Ropp4,R_density4:Rden4,R_decision4:Rdec4,R_total5:Rtotal5,R_opportunity5:Ropp5,R_density5:Rden5,R_decision5:Rdec5});
}
if(totalPools!==33181)fail('总池');
fs.writeFileSync(path.join(DIR,'R12_coverage_histogram.jsonl'),coverage.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R12_opportunity_space.jsonl'),oppSpace.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R12_perwindow.jsonl'),perwindow.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R12_frontier_audit.jsonl'),perwindow.map(x=>JSON.stringify({issue:x.issue,segment:x.segment,structure:x.structure,frontierSize:x.frontierSize,m0:x.m0})).join('\n')+'\n');

// 汇总
const valid=perwindow.filter(p=>!p.empty);
function agg(recs,k){const field=s=>k==='k4'?`${s}4`:`${s}5`;const I=recs.reduce((s,p)=>s+p[field('I')],0),q=recs.reduce((s,p)=>s+p[field('q')],0),Y=recs.reduce((s,p)=>s+p[field('Y')],0),sSum=recs.reduce((s,p)=>s+p[field('s')],0),dSum=recs.reduce((s,p)=>s+p[field('d')],0);return{opportunities:I,expected:q,diff:I-q,ratio:q>0?I/q:null,m0Success:Y,missed:I-Y,meanS:sSum/recs.length,meanD:dSum/recs.length};}
const opportunitySummary={k4:{all:agg(valid,'k4'),early:agg(valid.filter(p=>p.segment==='early'),'k4'),late:agg(valid.filter(p=>p.segment==='late'),'k4')},k5:{all:agg(valid,'k5'),early:agg(valid.filter(p=>p.segment==='early'),'k5'),late:agg(valid.filter(p=>p.segment==='late'),'k5')}};
fs.writeFileSync(path.join(DIR,'R12_opportunity_summary.json'),JSON.stringify(opportunitySummary,null,2));

function contribAgg(recs,k){const f=s=>k==='k4'?`${s}4`:`${s}5`;const m=a=>a.reduce((s,x)=>s+x,0)/a.length;const tot=recs.map(p=>p[f('R_total')]),opp=recs.map(p=>p[f('R_opportunity')]),den=recs.map(p=>p[f('R_density')]),dec=recs.map(p=>p[f('R_decision')]);return{R_total:{sum:tot.reduce((s,x)=>s+x,0),mean:m(tot),pos:tot.filter(x=>x>0).length,neg:tot.filter(x=>x<0).length,zero:tot.filter(x=>x===0).length},R_opportunity:{sum:opp.reduce((s,x)=>s+x,0),mean:m(opp),pos:opp.filter(x=>x>0).length,neg:opp.filter(x=>x<0).length,zero:opp.filter(x=>x===0).length},R_density:{sum:den.reduce((s,x)=>s+x,0),mean:m(den),pos:den.filter(x=>x>0).length,neg:den.filter(x=>x<0).length,zero:den.filter(x=>x===0).length},R_decision:{sum:dec.reduce((s,x)=>s+x,0),mean:m(dec),pos:dec.filter(x=>x>0).length,neg:dec.filter(x=>x<0).length,zero:dec.filter(x=>x===0).length}};}
const decomposition={k4:{all:contribAgg(valid,'k4'),early:contribAgg(valid.filter(p=>p.segment==='early'),'k4'),late:contribAgg(valid.filter(p=>p.segment==='late'),'k4')},k5:{all:contribAgg(valid,'k5'),early:contribAgg(valid.filter(p=>p.segment==='early'),'k5'),late:contribAgg(valid.filter(p=>p.segment==='late'),'k5')}};
fs.writeFileSync(path.join(DIR,'R12_contribution_decomposition.json'),JSON.stringify(decomposition,null,2));
function segSummary(recs){return{valid:recs.length,early:recs.filter(p=>p.segment==='early').length,late:recs.filter(p=>p.segment==='late').length,k4:agg(recs,'k4'),k5:agg(recs,'k5')};}
fs.writeFileSync(path.join(DIR,'R12_segment_summary.json'),JSON.stringify({all:segSummary(valid),early:segSummary(valid.filter(p=>p.segment==='early')),late:segSummary(valid.filter(p=>p.segment==='late'))},null,2));
// 高命中窗口/G41
const high=valid.filter(p=>p.I4).map(p=>({issue:p.issue,segment:p.segment,structure:p.structure,candidateCount:p.candidateCount,activeCount:p.activeCount,Kmax:p.Kmax,searchType:p.searchType,frontierSize:p.frontierSize,actual:replay.get(p.issue).actual.map(Number),m0Pool:p.m0,m0Hit:p.m0hit,J4:p.j4,J5:p.j5,q4:p.q4,q5:p.q5,d4:p.d4,d5:p.d5,s4:p.s4,s5:p.s5,G4:p.j4>0?(p.frontierSize===p.j4?'G43':(p.Y4?'G42':'G41')):'G40',R_opportunity:p.R_opportunity4,R_density:p.R_density4,R_decision:p.R_decision4}));
fs.writeFileSync(path.join(DIR,'R12_highhit_windows.jsonl'),high.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(DIR,'R12_G41_cases.jsonl'),high.filter(x=>x.G4==='G41').map(x=>JSON.stringify(x)).join('\n')+'\n');
// 全中
const full=valid.filter(p=>p.j5>0).map(p=>({issue:p.issue,segment:p.segment,structure:p.structure,frontierSize:p.frontierSize,actual:replay.get(p.issue).actual.map(Number),m0Pool:p.m0,m0Hit:p.m0hit,J5:p.j5,q5:p.q5,d5:p.d5,s5:p.s5,R_total:p.R_total5,R_opportunity:p.R_opportunity5,R_density:p.R_density5,R_decision:p.R_decision5}));
fs.writeFileSync(path.join(DIR,'R12_fullhit_cases.json'),JSON.stringify(full,null,2));
// 分层
const strata={};for(const [key,recs] of Object.entries({early:valid.filter(p=>p.segment==='early'),late:valid.filter(p=>p.segment==='late'),'30110':valid.filter(p=>p.structure===30110),'30020':valid.filter(p=>p.structure===30020),'20111':valid.filter(p=>p.structure===20111),'20201':valid.filter(p=>p.structure===20201),exact:valid.filter(p=>p.searchType==='exact'),heuristic:valid.filter(p=>p.searchType==='heuristic'),'2-5':valid.filter(p=>p.frontierSize>=2&&p.frontierSize<=5),'6-10':valid.filter(p=>p.frontierSize>=6&&p.frontierSize<=10),'11-20':valid.filter(p=>p.frontierSize>=11&&p.frontierSize<=20),'21-50':valid.filter(p=>p.frontierSize>=21&&p.frontierSize<=50),'51+':valid.filter(p=>p.frontierSize>=51)})){const o=agg(recs,'k4');strata[key]={windows:recs.length,meanQ:recs.reduce((s,p)=>s+p.q4,0)/recs.length,expectedOpp:o.expected,actualOpp:o.opportunities,oppRatio:o.ratio,meanD:recs.reduce((s,p)=>s+p.d4,0)/recs.length,meanS:recs.reduce((s,p)=>s+p.s4,0)/recs.length,B1:recs.reduce((s,p)=>s+p.q4*p.d4,0),M0:o.m0Success,R_opportunity:recs.reduce((s,p)=>s+p.R_opportunity4,0),R_density:recs.reduce((s,p)=>s+p.R_density4,0),R_decision:recs.reduce((s,p)=>s+p.R_decision4,0),R_total:recs.reduce((s,p)=>s+p.R_total4,0)};}
fs.writeFileSync(path.join(DIR,'R12_strata_summary.json'),JSON.stringify(strata,null,2));
// 参考
function poissonBinomial(probs){let dp=[1];for(const p of probs){const nd=new Array(dp.length+1).fill(0);for(let k=0;k<dp.length;k++){nd[k]+=(1-p)*dp[k];nd[k+1]+=p*dp[k];}dp=nd;}return dp;}
function quantile(d,q){let tot=d.reduce((a,b)=>a+b,0),cum=0;for(let k=0;k<d.length;k++){cum+=d[k];if(cum/tot>=q)return k;}return d.length-1;}
const opportunityReference={};for(const seg of ['all','early','late']){const recs=seg==='all'?valid:valid.filter(p=>p.segment===seg);for(const k of ['k4','k5']){const probs=recs.map(p=>k==='k4'?p.q4:p.q5);const dp=poissonBinomial(probs);const actual=recs.filter(p=>k==='k4'?p.I4:p.I5).length;opportunityReference[`${seg}_${k}`]={expected:probs.reduce((s,x)=>s+x,0),variance:probs.reduce((s,x)=>s+x*(1-x),0),ci95:[quantile(dp,0.025),quantile(dp,0.975)],actual,upperTail:dp.slice(actual).reduce((a,b)=>a+b,0),lowerTail:dp.slice(0,actual+1).reduce((a,b)=>a+b,0)};}}
fs.writeFileSync(path.join(DIR,'R12_opportunity_reference.json'),JSON.stringify(opportunityReference,null,2));
fs.writeFileSync(path.join(DIR,'R12_density_reference.json'),JSON.stringify({note:'条件密度参考由覆盖重数直方图条件分布计算'},null,2));
fs.writeFileSync(path.join(DIR,'R12_decision_reference.json'),JSON.stringify({note:'沿用R11核准的B1条件分布'},null,2));
// 区块 Bootstrap
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function boot(domain,field){const rng=mulberry32(20261227);const vals=[];const eff=[];let failed=0;const n=domain.length,bl=Math.min(33,n);for(let b=0;b<10000;b++){const sample=[];while(sample.length<n){const st=Math.floor(rng()*(n-bl+1));for(let i=0;i<bl&&sample.length<n;i++)sample.push(domain[st+i]);}const sel=sample.map(i=>perwindow[i]).filter(p=>!p.empty);eff.push(sel.length);if(!sel.length){failed++;continue;}vals.push(sel.reduce((s,p)=>s+p[field],0)/sel.length);}const v=vals.sort((x,y)=>x-y);const pt=(()=>{const a=domain.map(i=>perwindow[i]).filter(p=>!p.empty);return a.length?a.reduce((s,p)=>s+p[field],0)/a.length:null;})();return{pointEstimate:pt,bootstrapMean:vals.reduce((s,x)=>s+x,0)/vals.length,ci95:[v[Math.floor(0.025*v.length)],v[Math.floor(0.975*v.length)]],effectiveB:vals.length,failed,effMin:eff.length?Math.min(...eff):null,effMax:eff.length?Math.max(...eff):null,effMean:eff.length?eff.reduce((s,x)=>s+x,0)/eff.length:null,originalN:n,originalValidN:domain.map(i=>perwindow[i]).filter(p=>!p.empty).length,blockLen:bl,B:10000,seed:20261227};}
const allIdx=perwindow.map((_,i)=>i),earlyIdx=perwindow.map((p,i)=>p.segment==='early'?i:-1).filter(i=>i>=0),lateIdx=perwindow.map((p,i)=>p.segment==='late'?i:-1).filter(i=>i>=0);
const block={};for(const seg of ['all','early','late']){const dom=seg==='all'?allIdx:seg==='early'?earlyIdx:lateIdx;block[seg]={};for(const f of ['R_total4','R_opportunity4','R_density4','R_decision4','R_total5','R_opportunity5','R_density5','R_decision5'])block[seg][f]=boot(dom,f);}
fs.writeFileSync(path.join(DIR,'R12_block_bootstrap.json'),JSON.stringify(block,null,2));
fs.writeFileSync(path.join(DIR,'R12_input_audit.json'),JSON.stringify({windows:windows.length,valid:valid.length,totalPools,b4,b5},null,2));
console.log('done',JSON.stringify({totalPools,valid:valid.length,opp4:valid.filter(p=>p.I4).length,opp5:valid.filter(p=>p.I5).length,decomp4:decomposition.k4.all,decomp5:decomposition.k5.all}));
