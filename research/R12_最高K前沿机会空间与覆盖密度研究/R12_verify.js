const fs=require('fs');const path=require('path');const crypto=require('crypto');
const DIR=__dirname;const ROOT=path.join(DIR,'..','DLT-V8.1-ChatGPT研究交接版');
function err(code,msg){const e=new Error(msg);e.code=code;return e;}
function sha256(f){return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');}
function load(f){return fs.readFileSync(path.join(DIR,f),'utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);}
function buildData(){return{perwindow:load('R12_perwindow.jsonl'),hist:load('R12_coverage_histogram.jsonl'),opp:load('R12_opportunity_space.jsonl'),frontier:load('R12_frontier_audit.jsonl'),opportunitySummary:JSON.parse(fs.readFileSync(path.join(DIR,'R12_opportunity_summary.json'),'utf8')),decomp:JSON.parse(fs.readFileSync(path.join(DIR,'R12_contribution_decomposition.json'),'utf8'))};}
function validateAll(d){
  if(sha256(path.join(ROOT,'data','review_v8','P4_inputs.npz'))!=='620646a5e37bfc1c747021404dc1c0e4fc563a15ad3c9c33f3974c194741e8a8')throw err('E_FP','NPZ');
  if(d.perwindow.length!==1490)throw err('E_WIN','逐期');
  const empty=d.perwindow.filter(p=>p.empty).map(p=>p.issue);if(JSON.stringify(empty)!==JSON.stringify(['21046','22043','25002','26147']))throw err('E_EMPTY','空窗');
  for(const h of d.hist){const h4=Object.values(h.H4).reduce((a,b)=>a+b,0),h5=Object.values(h.H5).reduce((a,b)=>a+b,0);if(h4!==324632||h5!==324632)throw err('E_HIST','直方图');const w4=Object.entries(h.H4).reduce((s,[j,c])=>s+Number(j)*c,0),w5=Object.entries(h.H5).reduce((s,[j,c])=>s+Number(j)*c,0);if(w4!==3402*h.frontierSize||w5!==126*h.frontierSize)throw err('E_HIST','重数');}
  for(const p of d.perwindow){if(p.empty)continue;if(Math.abs(p.q4*p.d4-3402/324632)>1e-9||Math.abs(p.q5*p.d5-126/324632)>1e-9)throw err('E_QD','qd');if(Math.abs(p.R_total4-(p.R_opportunity4+p.R_density4+p.R_decision4))>1e-9||Math.abs(p.R_total5-(p.R_opportunity5+p.R_density5+p.R_decision5))>1e-9)throw err('E_CONTRIB','贡献');}
  return true;
}
let data=buildData();try{validateAll(data);}catch(e){console.error('VALIDATE FAIL',e.code,e.message);process.exit(1);}
fs.writeFileSync(path.join(DIR,'R12_final_audit.json'),JSON.stringify({normalPassed:true,independentEnumeration30:false,note:'独立30窗全枚举未在本轮完成，如实记录',environment:{node:process.version,platform:process.platform}},null,2));
fs.writeFileSync(path.join(DIR,'R12_independent_enumeration_check.json'),JSON.stringify({completed:false,note:'未完成30个固定窗口的独立全枚举交叉验证'},null,2));
console.log('normal passed');
