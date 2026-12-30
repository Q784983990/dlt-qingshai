const {fs,path,sha,assert}=require('./input')
function validate(base,dir){
 let files=fs.readdirSync(base).filter(n=>n.startsWith('R14_')),errors=[],checks={}
 assert(files.length>=21)
 for(let file of files){
 let left=path.join(base,file),right=path.join(dir,file),hash=sha(left),actual=sha(right)
 checks[file]={expected:hash,actual}
 if(actual===hash)continue
 let fail=(field,reason)=>{if(errors.length<60)errors.push({file,field,reason})}
 function check(x,y,p=''){
 if(x===y)return
 if(typeof x!=typeof y||x==null||y==null||Array.isArray(x)!=Array.isArray(y))return fail(p,'TYPE')
 if(typeof x!='object')return fail(p,'VALUE')
 if(Array.isArray(x)&&x.length!==y.length)return fail(p,'LENGTH')
 for(let k of Object.keys(x)){let q=p?p+'.'+k:k;if(!Object.hasOwn(y,k))fail(q,'MISSING');else check(x[k],y[k],q)}
 for(let k of Object.keys(y))if(!Object.hasOwn(x,k))fail(p+'.'+k,'EXTRA')
 }
 let a=fs.readFileSync(left,'utf8'),b=fs.readFileSync(right,'utf8')
 if(file.endsWith('.md'))fail('report','REPORT')
 else if(file.endsWith('.jsonl')){
 let aa=a.trim().split(/\r?\n/),bb=b.trim().split(/\r?\n/)
 if(aa.length!=bb.length)fail('records','LENGTH')
 for(let i=0;i<Math.min(aa.length,bb.length);i++)if(aa[i]!==bb[i])check(JSON.parse(aa[i]),JSON.parse(bb[i]),String(i))
 }else{
 let xx=JSON.parse(a),yy=JSON.parse(b)
 if(file.includes('exploratory')&&Array.isArray(yy)){
 let seen=new Set();for(let [i,r] of yy.entries()){if(seen.has(r?.id))fail(i+'.id','DUPLICATE');seen.add(r?.id)}
 }
 check(xx,yy)
 }
 }
 return {errors,checks}
}
let out=validate(process.argv[2],process.argv[3])
console.log(JSON.stringify(out))
process.exitCode=out.errors.length?2:0
