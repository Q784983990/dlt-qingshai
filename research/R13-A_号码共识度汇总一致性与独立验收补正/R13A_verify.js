'use strict'
const {fs,path,dir,original,assert,eq,sha,save}=require('./base'),{file}=require('./validate'),{run,suite}=require('./injections')
const opts=process.argv.slice(2)
if(opts.length&&!(opts.length==2&&opts[0]=='--candidate'))throw Error('Use node R13A_verify.js [--candidate path]')
const target=opts.length?path.resolve(opts[1]):original
function verify(){
 const {expected,inputs,audit}=require('./build')()
 let tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'R13A-')),base=path.join(tmp,'expected.json'),copy=path.join(tmp,'candidate')
 try{
 fs.writeFileSync(base,JSON.stringify(expected));let digest=sha(base)
 let normal=run(base,target,digest)
 if(!normal.ok){console.error(JSON.stringify(normal.errors));process.exitCode=2;return}
 if(opts.length){console.log('PASS: candidate semantic checks');return}
 fs.mkdirSync(copy)
 for(let k of Object.keys(expected)){let n=file(k);fs.copyFileSync(path.join(target,n),path.join(copy,n))}
 let control=run(base,copy,digest);eq(control.status,0);eq(control.report,normal.report)
 save('input_audit',inputs)
 save('summary_field_audit',{status:'PASS',normalExit:normal.status,baselineSHA256:digest,method:'recursive exact schema, ordered arrays, finite numbers, exact integers and p values, other floats absolute tolerance 1e-9',files:normal.report})
 save('test_family_audit',normal.familyAudit);save('reference_audit',{method:'independent subset moments + original simulation replay',segments:audit})
 console.log('Baseline PASS, testing candidate copies')
 let results=suite(base,copy,digest)
 let restored=run(base,copy,digest);eq(restored.status,0);eq(restored.report,normal.report)
 save('injection_tests',results)
 for(let [n,h] of Object.entries(inputs.originalFiles))eq(sha(path.join(original,n)),h)
 let changes={sourceDirectory:original,changedOriginalFiles:[],newDirectory:dir,changes:['immutable CSV snapshots and input locks','independent reconstruction and recursive field validation','explicit 115-test family','simulation calibration and support checks','formal subprocess mutations','evidence grades supplement'],modelChanges:[],newResearch:false}
 save('change_log',changes)
 require('./interpret')(expected,results,normal)
 save('final_audit',{status:'PASS',node:process.version,platform:process.platform,arch:process.arch,time:new Date(),manifestEntries:33,inputs:Object.keys(inputs.inputs).length,normalExit:normal.status,copyExit:control.status,restoredExit:restored.status,filesChecked:Object.keys(normal.report).length,leafChecks:Object.values(normal.report).reduce((s,x)=>s+x.leaves,0),exploratory:normal.familyAudit.unique,blockStatistics:3*33*2,conditionalChecks:Object.values(audit).reduce((n,o)=>n+Object.keys(o).length,0),injections:results.length,intercepted:results.filter(x=>x.intercepted).length,failed:results.filter(x=>!x.intercepted).length,originalUnchanged:true})
 console.log('PASS',results.length)
 }finally{
 if(path.dirname(tmp)===require('os').tmpdir()&&path.basename(tmp).startsWith('R13A-'))fs.rmSync(tmp,{recursive:true,force:true})
 }
}
try{verify()}catch(e){console.error(e);process.exitCode=1;if(!opts.length)save('final_audit',{status:'FAIL',reason:e.message})}
