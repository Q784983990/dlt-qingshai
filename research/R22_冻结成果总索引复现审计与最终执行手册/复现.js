const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto')
process.chdir(__dirname)
const root=path.resolve('..'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),sha=f=>hash(fs.readFileSync(f)),dirs=fs.readdirSync('..',{withFileTypes:true}).filter(x=>x.isDirectory()&&/^R(0[1-9]|1\d|2[01])[-_]/.test(x.name))
let paths=Object.fromEntries(dirs.map(x=>[x.name.split('_')[0],'../'+x.name]))
paths['R12-A']=paths.R12+'/独立复算'
let commands={}
for(let [id,p] of Object.entries(paths)){
 let e=fs.readdirSync(p).find(x=>/_verify\.js$/.test(x))
 commands[id]=e?[e]:[]
}
Object.assign(commands,{'R01-A':['R01A_统计校验脚本.js'],'R01-A.1':['R01A1_修正脚本.js'],R17:['R17_verify.js','inject.js'],R18:['R18_独立验收程序.js','R18_异常注入程序.js','终验.js'],R19:['R19_独立验收程序.js','R19_异常注入程序.js','终验.js'],'R19-A':['R19_独立验收程序.js','R19_异常注入程序.js'],R20:['R20_终验.js'],R21:['R21_终验.js']})
function files(p){return fs.readdirSync(p,{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).map(x=>path.relative(p,path.join(x.parentPath,x.name)).replaceAll('\\','/')).sort()}
let fingerprints=p=>Object.fromEntries(files(p).map(f=>[f,sha(path.join(p,f))])),tree=v=>hash(JSON.stringify(v))
function run(study){
 let src=paths[study],before=fingerprints(src),entry=commands[study],base={study,entry,before:tree(before),node:process.version}
 if(!entry.length)return {...base,exit:null,tests:null,restore:null,final:base.before,state:'无独立验收入口，仅档案核验'}
 let tmp=fs.mkdtempSync(path.join(root,'.r22-')),steps=[]
 try{
 fs.cpSync(src,tmp,{recursive:true})
 if(tree(fingerprints(tmp))!==base.before)throw Error('copy')
 let env={...process.env,R12_ROOT:root+'/',R13_ROOT:root,R13_DYNAMIC:path.resolve(paths['R13-A'],'动态快照_26149')}
 for(let f of entry){
 let z=cp.spawnSync(process.execPath,[f],{cwd:tmp,env,encoding:'utf8',maxBuffer:32*1024*1024})
 let msg=(z.stderr||'').replaceAll(tmp,'<copy>').replaceAll(root,'<root>').replace(/([A-Z]:[\\/]).*/gi,'<local>').slice(0,480)
 steps.push({file:f,exit:z.status,stdout:hash(z.stdout||''),stderr:hash(z.stderr||''),error:z.status?msg:null})
 if(z.status!==0)break
 }
 let after=fingerprints(tmp),changed=Object.keys(after).filter(k=>before[k]!==after[k])
 let fn=fs.readdirSync(tmp).find(x=>/(negative_tests|injection_tests|异常注入结果)\.json$/.test(x)),test=fn?JSON.parse(fs.readFileSync(path.join(tmp,fn),'utf8').trim()):null
 let result=fs.readdirSync(tmp).find(x=>/(final_audit|最终验收结果)\.json$/.test(x)),a=result?JSON.parse(fs.readFileSync(path.join(tmp,result),'utf8').trim()):{}
 let exit=steps.at(-1).exit,tests=exit===0?(Array.isArray(test)?test.length:(a.injections??test?.log?.length??test?.tests?.length??test?.results?.length??a.injectionTests?.length??(typeof a.tests==='number'?a.tests:null))):null
 if(Array.isArray(test)&&exit!==0)tests=test.length
 let out={...base,steps,exit,tests,restore:exit===0?(test?.restored??a.restored??a.restoredExit??null):null,final:tree(after),changed,failedCases:Array.isArray(test)?test.filter(t=>t.passed===false).map(t=>t.testId):[],finalAudit:result?after[result]:null,state:exit===0?'PASS':'FAIL'}
 if(tree(fingerprints(src))!==base.before)throw Error('source changed')
 return out
 }finally{if(path.dirname(tmp)===root&&path.basename(tmp).startsWith('.r22-'))fs.rmSync(tmp,{recursive:true,force:true})}
}
module.exports={paths,commands,sha,hash,files,fingerprints,tree}
if(require.main===module){
 let list=process.argv.slice(2);if(!list.length)list=Object.keys(paths)
 fs.mkdirSync('复现记录',{recursive:true})
 for(let id of list){let r=run(id);fs.writeFileSync('复现记录/'+id+'.json',JSON.stringify(r,null,2));console.log(id,r.exit,r.tests,r.restore,r.steps?.at(-1).error?.slice(0,120))}
}


