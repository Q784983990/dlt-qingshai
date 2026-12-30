const verify=require('./R22_独立验收程序'),{cases,execute}=require('./R22_异常注入程序'),fs=require('fs'),assert=require('assert/strict'),{sha}=require('./复现')
try{
 const n=require('./R22_研究计划.json').tests
 assert.equal(n,24);assert.equal(cases.length,n)
 const start=verify()
 execute()
 let {log,normal,restored}=JSON.parse(fs.readFileSync('R22_异常注入结果.json'))
 assert.deepEqual([normal,restored,log.length],[0,0,n])
 log.forEach((x,i)=>assert(x.id===i+1&&x.expected===cases[i][4]&&x.actual===x.expected&&x.exit===2&&x.restoreExit===0&&x.blocked))
 assert.deepEqual(start,verify())
 let files=fs.readdirSync('.').filter(f=>f!=='R22_最终验收结果.json'&&/^R22_/.test(f))
 let result={R22:'PASS',scope:'索引与审计完整性。历史验收未全部通过。',historical:start,tests:n,blocked:n,normal,restored,restorePasses:n,hashes:Object.fromEntries(files.map(f=>[f,sha(f)]))}
 fs.writeFileSync('R22_最终验收结果.json',JSON.stringify(result,null,2)+'\n')
 console.log('FINAL PASS',n)
}catch(e){console.error(e.message);process.exit(2)}
