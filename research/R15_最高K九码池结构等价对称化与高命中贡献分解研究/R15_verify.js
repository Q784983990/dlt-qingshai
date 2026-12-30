const {fs,path,dir,eq,json}=require('./base'),{check,suite}=require('./inject'),os=require('os')
const save=(k,v)=>fs.writeFileSync(path.join(dir,'R15_'+k+'.json'),JSON.stringify(v,null,2)+'\n')
function verify(){
 let tmp=fs.mkdtempSync(path.join(os.tmpdir(),'R15-')),ref=path.join(tmp,'reference'),copy=path.join(tmp,'candidate')
 try{
 fs.mkdirSync(ref)
 let audit=require('./R15_run')(ref,true)
 let normal=check(ref,process.argv[2]?path.resolve(process.argv[2]):dir)
 if(normal.exit){console.error(normal.errors);process.exitCode=2;if(!process.argv[2])save('final_audit',{status:'FAIL',errors:normal.errors});return}
 if(process.argv[2]){console.log('Candidate PASS');return}
 fs.mkdirSync(copy);for(let file of fs.readdirSync(ref))fs.copyFileSync(path.join(dir,file),path.join(copy,file))
 let control=check(ref,copy);eq(control.exit,0)
 console.log('Candidate baseline OK',audit)
 let results=suite(ref,copy);save('injection_tests',results)
 let after=check(ref,copy);eq(after.exit,0);eq(after.checks,control.checks)
 save('final_audit',{status:'PASS',time:new Date(),node:process.version,os:[process.platform,os.release(),process.arch],originalExit:normal.exit,copyExit:control.exit,restoredExit:after.exit,tests:results.length,intercepted:results.filter(x=>x.intercepted).length,failed:results.filter(x=>!x.intercepted).length,orbitAudit:audit,files:normal.checks,inputCount:Object.keys(json(dir,'R15_input_audit.json').inputs).length,independent:['transposition by subset membership','direct pool occupancy and K scan','integer bivariate selection polynomial','explicit orbit checks','all conditional count margins vs exact rational counts','direct intersections and reconstructed aggregates','independent block sums and random starts','ID set and Holm'],shared:['frozen loader','simulation stream and index order replay','schema and report renderer']})
 console.log('PASS',results.length)
 }finally{if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('R15-'))fs.rmSync(tmp,{recursive:true,force:true})}
}
try{verify()}catch(e){if(!process.argv[2])save('final_audit',{status:'FAIL',error:e.message});console.error(e);process.exitCode=1}
