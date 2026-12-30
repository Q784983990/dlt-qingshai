const {load,save,eq,assert,sha,read}=require('./base')
require('child_process').execFileSync(process.execPath,['R18_独立验收程序.js'],{stdio:'inherit'})
let {normal,restored,log}=load('异常注入结果')
eq([normal,restored,log.length],[0,0,20])
assert(log.every(x=>x.exit===2&&x.blocked&&x.actual===x.expected))
let n=load('分段汇总').all.n
save('最终验收结果',{status:'PASS',plan:sha('R18_研究计划.json'),verifier:sha('R18_独立验收程序.js'),normal,restored,blocked:log.length,failed:0,windows:n,pairs:n*66,pools:n*495,relations:n*2970,excludedAfter:26147,checks:['source hashes and history continuity','strict lag and full recount','dual tie assignments','joint update and action/path coding','unique actual match','incidence matrix and per-pool lookup','hypergeometric counts','all early late independent aggregation','report comparison and key arithmetic']})
