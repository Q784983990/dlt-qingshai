const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process'),assert=require('assert/strict')
process.chdir(__dirname)
let d=fs.mkdtempSync(path.join(os.tmpdir(),'R17-')),log=[]
try{
for(let f of fs.readdirSync('.').filter(f=>/\.(json|md|csv)$/.test(f)))fs.copyFileSync(f,path.join(d,f))
function run(){return cp.spawnSync(process.execPath,['R17_verify.js',d],{encoding:'utf8'})}
assert.equal(run().status,0)
function edit(n,k,v,code){
let file='R17_'+n+'.json',p=path.join(d,file),raw=fs.readFileSync(p),a=JSON.parse(raw),keys=k.split('.'),last=keys.pop(),b=keys.reduce((x,i)=>x[i],a),old=b[last]
if(v===null)delete b[last];else b[last]=v
fs.writeFileSync(p,JSON.stringify(a))
let r=run(),reason=r.stderr.trim()
fs.writeFileSync(p,raw)
assert.equal(reason,code);assert.equal(r.status,2)
log.push({id:log.length+1,file,field:k,old,modified:v??'deleted',expected:code,reason,exit:r.status,blocked:true})
}
edit('input_audit','range.1','26149','boundary')
for(let [k,v,c] of [['1.spec.id','restriction.main.all.0.33','family'],['0.spec.B',1,'job'],['0.alpha',.05,'alpha'],['1.params.achieved',.1,'target'],['0.curve.0.N',51,'looks'],['0.curve.0.rawMean',0,'information'],['0.curve.0.fixed.p',.8,'rate'],['1.curve.2.sequential.mcSE',null,'mcSE'],['1.curve.2.fixed.mc95.1',.8,'Wilson']])edit('power_curves',k,v,c)
edit('sample_sizes','6.first',1,'sample')
edit('mde','0.estimate',.8,'mde')
edit('null_calibration','0.alpha',.99,'null_calibration')
assert.equal(run().status,0)
require('./model').save('injection_tests',{normal:0,restored:0,log});console.log(log.length,'PASS')
}finally{for(let f of fs.readdirSync(d))fs.unlinkSync(path.join(d,f));fs.rmdirSync(d)}
