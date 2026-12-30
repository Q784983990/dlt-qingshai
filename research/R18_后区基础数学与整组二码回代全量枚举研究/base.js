const fs=require('fs'),assert=require('assert/strict'),eq=assert.deepEqual,crypto=require('crypto')
process.chdir(__dirname)
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),read=f=>fs.readFileSync(f,'utf8').trim(),load=f=>JSON.parse(read('R18_'+f+'.json')),save=(f,x)=>fs.writeFileSync('R18_'+f+'.json',JSON.stringify(x)+'\n')
eq(sha('R18_研究计划.json'),'8e5f2c4472f8acea155711b2933263f0b44cebebf880829d69e3a18d44868fad')
let plan=load('研究计划'),range=n=>Array.from({length:n},(_,i)=>i),U=range(12).map(i=>i+1),zero=n=>Array(n).fill(0),sum=a=>a.reduce((s,x)=>s+x,0)
function data(){
let file='data/dlt_all.csv',snap='../R13-A_号码共识度汇总一致性与独立验收补正/动态快照_26149/dlt_all.csv',src='../DLT-V8.1-ChatGPT研究交接版/data/analyze_back_33roll5.py',hashes={}
for(let f of [file,snap,src,plan.source.split(' ')[0]])eq(hashes[f]=sha(f),f.endsWith('csv')?plan.data:plan.sha)
let rows=read(file).split(/\r?\n/).slice(1).map(l=>{let a=l.split(',');eq(a.length,9);return [+a[0],a[1],a.slice(7).map(Number)]})
eq(rows.length,2967)
let years={}
rows.forEach(([i,d,p],k)=>{
let y=Math.floor(i/1000);eq(i%1000,years[y]=(years[y]||0)+1);eq(+d.slice(0,4),2000+y);eq(new Date(d).toISOString().slice(0,10),d);assert(!k||d>rows[k-1][1]);assert(p[0]<p[1]&&p.every(x=>U.includes(x)))
})
eq(Object.keys(years).length,20)
let h=rows.slice(rows.findIndex(x=>x[0]===17001)-33,rows.findIndex(x=>x[0]===26148))
eq(h.length,1523);eq([h[33][0],h[773][0],h[774][0],h.at(-1)[0]],[17001,21150,22001,26147])
return {h,audit:{hashes,years,rows:rows.length,warm:[h[0][0],h[32][0]],valid:1490,early:741,late:749,missing:[],checks:'原库与快照字节一致；年内从001连续，日期严格递增，后区两数严格升序且均在1至12。跨年末期以两库为准。'}}
}
module.exports={fs,assert,eq,sha,read,load,save,plan,range,U,zero,sum,data}
