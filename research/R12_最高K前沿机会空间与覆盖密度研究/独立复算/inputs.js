const fs=require('fs'),assert=require('assert/strict'),sha=b=>require('crypto').createHash('sha256').update(b).digest('hex')
const root=process.env.R12_ROOT||'../../',base='DLT-V8.1-ChatGPT研究交接版/data/review_v8/',ref='R11-A.1_分层统计与独立验收最终补正/R11A1_'
let files=['P4_inputs.npz','replay.jsonl','frozen.json','original/records.jsonl'].map(x=>base+x).concat('R01_平均覆盖对照研究/R01_perwindow.jsonl','R10_第4位九码决胜与实际命中研究/R10_frontier_reproduction.jsonl',...['perwindow','frontier_pool_details','highhit_windows'].map(x=>ref+x+'.jsonl'))
let expected=`620646a5e37bfc1c747021404dc1c0e4fc563a15ad3c9c33f3974c194741e8a8
3c66681dd0f4ad37a6fb090ba9eed58babca55ed0c845b563537ddc3618091db
3a63795603d5f2f829ba526114294f6a237833303301abba8542bc44349e10fb
d433dab42bd9a31aea6837d5236e6b566bae7e3587a8a74b13ca3026c29954a8
0d6584ddaedb92f7911ddc7c331925adb53d7f4d14dac47b2a7d296d30fdaf9b
72805a05ab56777b1fc1b1b2bf2e836aa084ce0df347ad77f2dc719730fe434e`.split('\n')
const raw=files.map(f=>fs.readFileSync(root+f)),audit={hashes:raw.map((b,i)=>({file:files[i],sha256:sha(b),expected:expected[i],match:i<6?sha(b)==expected[i]:null})),arrays:{}}
assert(audit.hashes.slice(0,6).every(x=>x.match))
let z=raw[0],a={},o=0
while(z.readUInt32LE(o)==0x4034b50){
 let n=z.readUInt16LE(o+26),e=o+30+n,key=z.toString('ascii',o+30,e).split('.')[0],l=Number(z.readBigUInt64LE(e+12)),p=e+z.readUInt16LE(o+28),b=require('zlib').inflateRawSync(z.subarray(p,p+l));o=p+l
 let file=fs.readFileSync(root+'名额诊断_首轮/npy/'+key+'.npy')
 assert(b.equals(file),key);audit.arrays[key]={sha256:sha(b),byteEqual:true}
 a[key]=b.subarray(10+b.readUInt16LE(8))
}
assert.equal(Object.keys(a).length,8)
let lines=i=>raw[i].toString().trim().split(/\r?\n/).map(JSON.parse),map=i=>new Map(lines(i).map(x=>[x.issue,x]))
let r=lines(1),orig=map(3),one=map(4),ten=map(5),eleven=map(6),details=lines(7),high=map(8)
let size=m=>['2-5','6-10','11-20','21-50','51+'][[5,10,20,50,Infinity].findIndex(n=>m<=n)]
let save=(n,x,j=false)=>fs.writeFileSync('R12_'+n+'.json'+(j?'l':''),j?x.map(t=>JSON.stringify(t)).join('\n')+'\n':JSON.stringify(x,null,2))
module.exports={a,r,orig,one,ten,eleven,details,high,audit,size,save,assert,fs,sha}
