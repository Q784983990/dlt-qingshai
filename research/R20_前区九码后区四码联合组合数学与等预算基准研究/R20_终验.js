const {get,put,check,file,sha,seq,obj,raw}=require('./输入')
const cp=require('child_process')
try{
 require('./R20_独立验收程序')()
 const count=get('研究计划').negativeTests
 check(count===20,'plan count')
 cp.execFileSync(process.execPath,['R20_异常注入程序.js'],{stdio:'inherit'})
 const {log,normal,restored}=get('异常注入结果')
 const expected=['issue','empty flag','empty filled','前区理论分布.states.0.den','后区理论分布.states.0.den','cell count','cell duplicate','联合命中矩阵.rows.0','联合命中矩阵.cells.0.p','membership','scale.all.M0.J4.scaled','row1.joint.B0.label','等预算覆盖.overlap.43.union','summary.all.common','line count','duplicate or order','row1.joint.M0.keys','row1.keys','report','future']
 check(log.length===count&&normal===0&&restored===0&&new Set(log.map(x=>x.name)).size===count,'log')
 log.forEach((x,i)=>check(x.id===i+1&&x.exit===2&&x.restoreExit===0&&x.blocked===true&&x.expected===expected[i]&&x.actual===expected[i]&&Object.hasOwn(x,'old')&&Object.hasOwn(x,'value'),'case '+i))
 require('./R20_独立验收程序')()
 const s=get('分段汇总')
 let files=['输入.js','报告.js','R20_主程序.js','R20_独立复算程序.js','R20_独立验收程序.js','R20_异常注入程序.js','R20_终验.js','R20_研究计划.json','R20_输入审计.json','R20_异常注入结果.json','R20_研究报告.md']
 put('最终验收结果',{status:'PASS',normal,restored,tests:count,blocked:log.length,failed:0,recoveryPasses:log.length,raw:s.all.raw,front:s.all.front,back:s.all.back,common:s.all.common,empty:s.all.empty,segments:[s.early.common,s.late.common],cells:18,indicators:8,overlapCases:50,hashes:obj(files,f=>sha(f))})
 console.log('FINAL PASS',count)
}catch(e){console.error(e.message);process.exit(2)}
