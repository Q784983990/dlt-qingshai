const fs=require('fs'),crypto=require('crypto'),assert=require('assert/strict'),eq=assert.deepEqual
process.chdir(__dirname)
const path=require('path'),src=__dirname+'/../R18_后区基础数学与整组二码回代全量枚举研究/',file=n=>'R19_'+n,read=n=>fs.readFileSync(n,'utf8').trim(),get=n=>JSON.parse(read(file(n+'.json'))),put=(n,x)=>fs.writeFileSync(file(n+'.json'),JSON.stringify(x)+'\n'),sha=n=>crypto.createHash('sha256').update(fs.readFileSync(n)).digest('hex'),R=n=>JSON.parse(read(src+'R18_'+n+'.json')),idx=n=>Array.from({length:n},(_,i)=>i),sum=a=>a.reduce((s,x)=>s+x,0),zero=n=>Array(n).fill(0)
function input(){
eq(sha(file('研究计划.json')),'a45509c2ac530893de06fb90a9b5fdf8ff4112ed42861a06c82b81272de6a484')
let p=get('研究计划'),manifest=src+'SHA256SUMS.txt';eq(sha(manifest),p.manifest)
let files=read(manifest).split(/\r?\n/);eq(files.length,25)
for(let l of files){let [h,n]=l.split('  ');eq(sha(src+n),h.toLowerCase())}
let db=src.slice(__dirname.length+1)+'../R13-A_号码共识度汇总一致性与独立验收补正/动态快照_26149/dlt_all.csv'
eq(sha(db),R('研究计划').data)
let a=read(db).split(/\r?\n/).slice(1).map(x=>x.split(',')),h=a.slice(a.findIndex(x=>x[0]==='17001')-33,a.findIndex(x=>x[0]==='26148')).map(x=>[+x[0],x[1],x.slice(7).map(y=>y-1)])
eq(h.length,1523);eq([33,773,774,1522].map(i=>h[i][0]),[17001,21150,22001,26147])
h.forEach(([n,d,b],i)=>{eq(b.length,2);assert(b[0]>=0&&b[0]<b[1]&&b[1]<12&&b.every(Number.isInteger));if(i){let [m,e]=h[i-1];assert(d>e&&n>m&&(n===m+1||n%1000===1&&m%1000===Ryears[Math.floor(m/1000)]))}})
return {h,audit:{manifest:p.manifest,files:25,db,hash:sha(db),plan:sha(file('研究计划.json')),warm:[h[0][0],h[32][0]],range:[17001,26147],valid:1490,missing:[],duplicate:[],future:0,early:741,late:749}}
}
const Ryears=R('输入审计').years,{S,P}=R('索引'),M=R('二码四码覆盖矩阵'),U=idx(12)
module.exports={fs,eq,assert,path,src,file,read,get,put,sha,R,idx,sum,zero,input,S,P,M,U}

