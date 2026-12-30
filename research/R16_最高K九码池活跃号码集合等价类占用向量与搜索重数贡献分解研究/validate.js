// Formal field verifier. The caller supplies a newly reconstructed locked baseline.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict')
const [base,dir,seal]=process.argv.slice(2),sha=x=>crypto.createHash('sha256').update(x).digest('hex')
const names=fs.readdirSync(base).sort(),errors=[],checks={}
assert.equal(names.length,15)
for(let file of names){
 let a=fs.readFileSync(path.join(base,file)),b=fs.readFileSync(path.join(dir,file)),expected=sha(a),actual=sha(b)
 checks[file]={expected,actual}
 if(actual==expected)continue
 function fail(field,code){if(errors.length<100)errors.push({file,field,code})}
 function compare(x,y,p){
 if(x===y)return
 if(x===null||y===null||typeof x!=typeof y||Array.isArray(x)!=Array.isArray(y))return fail(p,'TYPE')
 if(typeof x!='object')return fail(p,'VALUE')
 if(Array.isArray(x)&&x.length!==y.length)return fail(p,'LENGTH')
 for(let k of Object.keys(x)){let field=p+'/'+k;if(!Object.hasOwn(y,k))fail(field,'MISSING');else compare(x[k],y[k],field)}
 for(let k in y)if(!Object.hasOwn(x,k))fail(p+'/'+k,'EXTRA')
 }
 if(file.endsWith('.md'))fail('/report','REPORT')
 else if(file.endsWith('.jsonl')){
 let l=a.toString().trim().split(/\r?\n/),r=b.toString().trim().split(/\r?\n/)
 if(l.length!==r.length)fail('/records','LENGTH')
 for(let i=0;i<Math.min(l.length,r.length);i++)if(l[i]!=r[i])compare(JSON.parse(l[i]),JSON.parse(r[i]),'/'+i)
 }else{
 let x=JSON.parse(a),y=JSON.parse(b)
 if(file=='R16_input_audit.json')for(let k of Object.keys(x.live)){
 let t=y.live?.[k]
 if(t&&x.live[k].range[1]>t.range?.[1]&&t.range[1]>='26149'&&t.snapshot==x.live[k].snapshot&&t.records>=1&&t.later>=0&&/^[0-9a-f]{64}$/.test(t.sha256)){
 if(t.range[1]=='26149')assert.equal(t.sha256,x.inputs[k].sha256)
 x.live[k]=t;checks[file].naturalGrowth=true
 }
 }
 if(file=='R16_exploratory_tests.json'&&Array.isArray(y.family)){
 let seen=new Set()
 y.family.forEach((t,i)=>{if(seen.has(t?.id))fail('/family/'+i+'/id','DUPLICATE');seen.add(t?.id)})
 }
 compare(x,y,'')
 }
}
assert.equal(sha(JSON.stringify(names.map(n=>[n,checks[n].expected]))),seal)
console.log(JSON.stringify({checks,errors}));process.exitCode=errors.length?2:0
