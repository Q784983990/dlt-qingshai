const {ck,sha,obj,get,put}=require('./io'),verify=require('./R21_独立验收程序'),{execute,cases}=require('./R21_异常注入程序')
try{
 let checks=verify(),n=get('研究计划').injections
 ck(cases.length===n&&n===20&&new Set(cases.map(x=>x[0])).size===n,'count')
 execute()
 let {log,normal,restored}=get('异常注入结果')
 ck(normal===0&&restored===0&&log.length===n,'restore')
 log.forEach((x,i)=>ck(x.id===i+1&&x.name===cases[i][0]&&x.key===cases[i][2]&&x.expected===cases[i][4]&&x.actual===x.expected&&x.exit===2&&x.restoreExit===0&&x.blocked,'case'))
 ck(verify().join()===checks.join(),'verify')
 let a=get('分段汇总').all
 put('最终验收结果',{engineering:'PASS',F1pass:get('统计检验').pass,windows:a.raw,issued:a.n,empty:a.empty,hist:a.hist,normal,restored,tests:n,blocked:n,failed:0,restores:n,maskSetChecks:checks,hashes:obj(['io.js','统计.js','报告.js','R21_主程序.js','R21_独立复算程序.js','R21_独立验收程序.js','R21_异常注入程序.js','R21_终验.js','R21_研究计划.json','R21_输入审计.json','R21_异常注入结果.json','R21_研究报告.md'],f=>sha(f))})
 console.log('FINAL PASS',n)
}catch(e){console.error(e.message);process.exit(2)}
