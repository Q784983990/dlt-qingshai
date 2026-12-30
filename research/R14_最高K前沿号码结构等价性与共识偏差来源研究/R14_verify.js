const {fs,path,eq,sha,assert,read}=require('./input'),{inject,check}=require('./inject')
const os=require('os'),dir=__dirname,save=(key,x)=>fs.writeFileSync(path.join(dir,'R14_'+key+'.json'),JSON.stringify(x,null,2)+'\n')
function verify(){
 eq(sha(path.join(dir,'plan.json')),'25c5cac19d27e024273bbc832196cafae5c9a11bc8717ff3e177da2e9a92f8fd')
 let tmp=fs.mkdtempSync(path.join(os.tmpdir(),'R14-check-')),base=path.join(tmp,'baseline'),copy=path.join(tmp,'copy')
 try{
 fs.mkdirSync(base);require('./R14_run')(base,true)
 let names=fs.readdirSync(base);eq(names.length,22)
 let normal=check(base,process.argv[2]?path.resolve(process.argv[2]):dir)
 if(normal.status){console.error(JSON.stringify(normal.errors));process.exitCode=2;if(!process.argv[2])save('final_audit',{status:'FAIL',errors:normal.errors});return}
 if(process.argv[2]){console.log('PASS candidate');return}
 console.log('Independent baseline passed')
 fs.mkdirSync(copy)
 for(let n of names)fs.copyFileSync(path.join(dir,n),path.join(copy,n))
 eq(check(base,copy).status,0)
 let results=inject(base,copy);save('injection_tests',results)
 eq(check(base,copy).status,0)
 save('final_audit',{status:'PASS',time:new Date(),runtime:[process.version,process.platform,process.arch],normal:0,restored:0,files:normal.checks,inputs:Object.keys(read(dir,'R14_input_audit.json').files).length,tests:results.length,intercepted:results.filter(t=>t.intercepted).length,failed:results.filter(t=>!t.intercepted).length,independent:['direct disjoint four-completion set comparison','transition by membership','K via legal set inclusion','seed reconstruction','L4 candidates and original weights','class-summed contributions','population second moments','block sums using independent cache','strata, denominators, ID set, Holm'],shared:['R13 frozen loaders','same simulation random stream replay','formatting and report rendering']})
 console.log('PASS',results.length)
 }finally{if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('R14-check-'))fs.rmSync(tmp,{recursive:true,force:true})}
}
try{verify()}catch(e){if(!process.argv[2])save('final_audit',{status:'FAIL',error:e.message});console.error(e);process.exitCode=1}
