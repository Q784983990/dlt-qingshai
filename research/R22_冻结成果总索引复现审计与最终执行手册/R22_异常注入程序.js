const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert/strict')
process.chdir(__dirname)
const I='研究总索引',A='复现审计',M='最终执行手册',T='标准登记与复盘模板'
const cases=[
 [M,null,'file',null,'missing '+M],
 [I,'R14','manifestSHA256','0'.repeat(64),'manifest hash'],
 [I,'R15','planSHA256','1'.repeat(64),'plan hash'],
 [I,'R16','zipSHA256','2'.repeat(64),'zip hash'],
 [I,'R17','historyRange.0',17002,'range'],
 [I,'R21','historyRange.1',26148,'range'],
 [I,'R18','status','执行中','status'],
 [I,'R15','rating','A','rating'],
 [I,'R20','label','联合实绩','H0'],
 [I,'R19-A','verifier','终验.js','entry'],
 [I,'R21','conclusion','F1已验证具有稳定预测优势。','F1'],
 [I,'R01','unknown',true,'fields'],
 [I,'R02','limitations',undefined,'fields'],
 [I,'R03','path','../R00_缺失','directory'],
 [I,'R12-A','validWindows',1490,'windows'],
 [I,'R13-A','frontEmpty.0',21047,'empties'],
 [I,'R17','dependencies.0','R23','dependencies'],
 [I,'R08','outputs.0.sha256','3'.repeat(64),'locked '+I],
 [A,'R11','exit',0,'exit'],
 [A,'R19-A','restore',2,'recovery'],
 [T,null,'POST.reference.label','ACTUAL_PRESEALED','template'],
 [M,null,'H0 解析期望不是真实后区命中','H0 解析期望等于真实命中','manual H0 解析期望不是真实后区命中'],
 [M,null,'历史归因不代表已验证的未来能力','历史归因代表未来能力','manual 历史归因不代表已验证的未来能力'],
 [I,'R13-A','outputs.0.path','../not-found','output path']
]
function execute(){
 let tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'R22-')),log=[]
 const file=k=>'R22_'+k+(k===M?'.md':'.json')
 function run(){return cp.spawnSync(process.execPath,['R22_独立验收程序.js',tmp],{encoding:'utf8'})}
 try{
 for(let k of [I,A,M,T,'旧包核对','研究计划'])fs.copyFileSync(file(k),path.join(tmp,file(k)))
 let normal=run();assert.equal(normal.status,0,normal.stderr)
 for(let [k,id,key,value,expected] of cases){
 let p=path.join(tmp,file(k)),text=fs.readFileSync(p,'utf8'),old
 if(key==='file'){old='present';fs.unlinkSync(p)}
 else if(k===M){old=key;fs.writeFileSync(p,text.replace(key,value))}
 else{
 let x=JSON.parse(text),y=k===I?x.find(v=>v.study===id):k===A?x.records.find(v=>v.study===id):x
 let t=key.split('.'),last=t.pop(),o=t.reduce((a,b)=>a[b],y)
 old=Object.hasOwn(o,last)?o[last]:{absent:true}
 if(value===undefined)delete o[last];else o[last]=value
 fs.writeFileSync(p,JSON.stringify(x,null,2)+'\n')
 }
 let bad=run();fs.writeFileSync(p,text)
 let restore=run(),actual=bad.stderr.trim()
 assert.equal(bad.status,2);assert.equal(actual,expected);assert.equal(restore.status,0,restore.stderr)
 log.push({id:log.length+1,study:id,file:file(k),field:key,old,value:value??{absent:true},expected,actual,exit:bad.status,restoreExit:restore.status,blocked:true})
 console.log('PASS',log.length,key)
 }
 let restored=run();assert.equal(restored.status,0)
 fs.writeFileSync('R22_异常注入结果.json',JSON.stringify({normal:normal.status,log,restored:restored.status},null,2)+'\n')
 }finally{for(let f of fs.readdirSync(tmp))fs.unlinkSync(path.join(tmp,f));fs.rmdirSync(tmp)}
}
module.exports={cases,execute}
if(require.main===module)execute()
