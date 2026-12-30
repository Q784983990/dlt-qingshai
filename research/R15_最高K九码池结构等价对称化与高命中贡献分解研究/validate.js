const {fs,path,sha,eq,assert}=require('./base')
const [ref,candidate]=process.argv.slice(2),files=fs.readdirSync(ref),checks={},errors=[]
eq(files.length,13)
for(let file of files){
 let p=path.join(ref,file),q=path.join(candidate,file),expected=sha(p),actual=sha(q)
 checks[file]={expected,actual};if(expected==actual)continue
 let error=(field,code)=>{if(errors.length<100)errors.push({file,field,code})}
 function walk(a,b,key){
 if(a===b)return
 if(a===null||b===null||typeof a!=typeof b||Array.isArray(a)!=Array.isArray(b))return error(key,'TYPE')
 if(typeof a!='object')return error(key,'VALUE')
 if(Array.isArray(a)&&a.length!=b.length)return error(key,'LENGTH')
 for(let k of Object.keys(a)){let field=key?key+'.'+k:k;if(!Object.hasOwn(b,k))error(field,'MISSING');else walk(a[k],b[k],field)}
 for(let k in b)if(!Object.hasOwn(a,k))error(key+'.'+k,'EXTRA')
 }
 let left=fs.readFileSync(p,'utf8'),right=fs.readFileSync(q,'utf8')
 if(file.endsWith('.md'))error('report','REPORT')
 else if(file.endsWith('.jsonl')){
 let a=left.trim().split(/\r?\n/),b=right.trim().split(/\r?\n/);if(a.length!=b.length)error('rows','LENGTH')
 for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i]!=b[i])walk(JSON.parse(a[i]),JSON.parse(b[i]),String(i))
 }else{
 let a=JSON.parse(left),b=JSON.parse(right)
 if(file=='R15_input_audit.json'){
 // Audit-time live metadata may advance, but both locked CSV snapshots and the frozen scope must match.
 for(let k in a.dynamic){
 let now=a.dynamic[k],prior=b.dynamic?.[k]
 if(prior&&now.range[1]>prior.range?.[1]&&prior.range[1]>='26149'&&prior.records>0&&prior.later>=0&&prior.snapshot===now.snapshot&&typeof prior.sha256=='string'&&/^[0-9a-f]{64}$/.test(prior.sha256)){
 if(prior.range[1]==='26149')eq(prior.sha256,a.inputs[k].sha256)
 checks[file].advanced=true;a.dynamic[k]=prior
 }
 }
 }
 if(file=='R15_exploratory_tests.json'&&Array.isArray(b.family)){
 let seen=new Set()
 b.family.forEach((x,i)=>{if(seen.has(x.id))error('family.'+i+'.id','DUPLICATE');seen.add(x.id)})
 }
 walk(a,b,'')
 }
}
console.log(JSON.stringify({checks,errors}));process.exitCode=errors.length?2:0
