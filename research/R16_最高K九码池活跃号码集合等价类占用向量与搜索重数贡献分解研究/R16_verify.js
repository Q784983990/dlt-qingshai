const {dir,fs,path,eq,json}=require('./base'),{seal,check,suite}=require('./inject'),os=require('os')
const save=(k,v)=>fs.writeFileSync(path.join(dir,'R16_'+k+'.json'),JSON.stringify(v,null,2)+'\n')
function main(){
 let tmp=fs.mkdtempSync(path.join(os.tmpdir(),'R16-audit-')),base=path.join(tmp,'reference'),copy=path.join(tmp,'candidate')
 try{
 fs.mkdirSync(base)
 let orbit=require('./R16_run')(base,true),lock=seal(base),normal=check(base,process.argv[2]?path.resolve(process.argv[2]):dir,lock)
 if(normal.exit){console.error(normal.errors);if(!process.argv[2])save('final_audit',{status:'FAIL',errors:normal.errors});process.exitCode=2;return}
 if(process.argv[2]){console.log('PASS candidate');return}
 fs.mkdirSync(copy);for(let f of fs.readdirSync(base))fs.copyFileSync(path.join(dir,f),path.join(copy,f))
 let baseline=check(base,copy,lock);eq(baseline.exit,0)
 console.log('Independent reconstruction and candidate PASS')
 let tests=suite(base,copy,lock);save('injection_tests',tests)
 let after=check(base,copy,lock);eq(after.exit,0);eq(after.checks,baseline.checks)
 save('final_audit',{status:'PASS',node:process.version,platform:process.platform,arch:process.arch,os:os.release(),time:new Date(),originalExit:normal.exit,candidateExit:baseline.exit,restoredExit:after.exit,tests:tests.length,intercepted:tests.filter(t=>t.intercepted).length,failed:tests.filter(t=>!t.intercepted).length,primary:2,exploratory:430,orbit,lock,files:normal.checks,independent:['frozen legal sets and transposition checks via R15 alternate mode','integer polynomial and orbit enumeration','direct M0 center and lex order','reversed A9 and per-vector sampling','multivariate conditional support by reverse recursion, integer moments','reference marginal and segment identities','block starts and direct sums','flow classification and ID/Holm reconstruction'],shared:['frozen loaders','random stream replay','report rendering']})
 console.log('PASS',tests.length)
 }finally{if(path.dirname(tmp)==os.tmpdir()&&path.basename(tmp).startsWith('R16-audit-'))fs.rmSync(tmp,{recursive:true,force:true})}
}
try{main()}catch(e){console.error(e);if(!process.argv[2])save('final_audit',{status:'FAIL',error:e.message});process.exitCode=1}
