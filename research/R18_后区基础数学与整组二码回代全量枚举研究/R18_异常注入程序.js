const {fs,eq,load,save,read,U,assert}=require('./base'),cp=require('child_process'),path=require('path')
const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'R18-')),log=[],W='逐期五档数据',B='全部二码回代数据',M='二码四码覆盖矩阵',D='并列规则诊断'
function run(){return cp.spawnSync(process.execPath,['R18_独立验收程序.js',dir],{encoding:'utf8'})}
function edit(name,n,field,val,expected){
 let ext=[W,B,D].includes(n)?'jsonl':n==='研究报告'?'md':'json',file='R18_'+n+'.'+ext,p=path.join(dir,file),src=fs.readFileSync(p,'utf8'),i=src.indexOf('\n'),old
 if(ext==='md'){old=field;assert(src.includes(old));fs.writeFileSync(p,src.replace(old,val))}
 else{
 let a=JSON.parse(ext==='jsonl'?src.slice(0,i):src),keys=field.split('.'),k=keys.pop(),obj=keys.reduce((x,j)=>x[j],a)
 old=obj[k]
 if(k==='length')old={length:old,removed:obj.at(-1)}
 obj[k]=val
 fs.writeFileSync(p,JSON.stringify(a)+(ext==='jsonl'?src.slice(i):''))
 }
 let r=run();fs.writeFileSync(p,src);let actual=r.stderr.trim()
 log.push({id:log.length+1,name,file,line:ext==='jsonl'?1:null,field,old,val,expected,actual,exit:r.status,blocked:r.status===2&&actual===expected})
 eq(actual,expected);eq(r.status,2)
}
try{
for(let f of fs.readdirSync('.').filter(x=>/\.(md|jsonl?)$/.test(x)))fs.copyFileSync(f,path.join(dir,f))
let normal=run();eq(normal.status,0)
let first=n=>JSON.parse(read('R18_'+n+'.jsonl').split('\n')[0]),w=first(W),b=first(B),d=first(D),m=load(M)
edit('历史期号',W,'issue',26148,'issue')
edit('窗口长度',W,'window.length',32,'window')
edit('移出期次',W,'removed',w.window[1],'remove')
edit('号码遗漏',M,'pairs.0.length',1,'domain2')
edit('号码重复',M,'pairs.0.1',1,'domain2')
edit('频次',W,'f.0',w.f[0]+1,'freq')
edit('分档',W,'t',w.t.slice(1)+w.t[0],'tiers')
edit('并列优先',D,'u',w.t,'tie')
function single(x){
 let f=w.f.map((v,k)=>v-Number(h0.includes(k+1))+Number(k+1===x)),r=U.slice().sort((a,b)=>f[b-1]-f[a-1]),mid=r.slice(2,10).sort((a,b)=>Math.abs(f[a-1]-5.5)-Math.abs(f[b-1]-5.5)||a-b).slice(0,2),rest=r.slice(2,10).filter(i=>!mid.includes(i))
 return [r.slice(0,2),rest.slice(0,3),mid,rest.slice(3),r.slice(-2)].findIndex(g=>g.includes(x))
}
let h0=require('./base').data().h[0][2],fake=m.pairs.map((p,i)=>{let a=b[i][0].split('');for(let x of p)a[x-1]=single(x);return a.join('')}),j=fake.findIndex((s,i)=>s!==b[i][0]);assert(j>=0)
edit('单码拼接（各自只加入一枚，沿用固定距离）',B,j+'.0',fake[j],'joint')
edit('动作',B,'0.3',b[0][3]==='00'?'01':'00','action')
edit('完整路径',B,'0.1',(b[0][1]+1)%25,'path')
edit('二码遗漏',M,'pairs.length',65,'length2')
edit('二码重复',M,'pairs.1',m.pairs[0],'unique2')
edit('四码遗漏',M,'pools.length',494,'length4')
edit('四码重复',M,'pools.1',m.pools[0],'unique4')
edit('覆盖矩阵',M,'edges.0.0',65,'matrix')
edit('基准分母','随机数学基准','den',65,'baseline')
edit('实开提前混入',W,'window.32',w.issue,'leak')
edit('早晚段统计','动作结构统计','early.0.actual',0,'segment')
edit('报告数字','研究报告','98,340','98,341','report')
let restored=run();eq(restored.status,0)
save('异常注入结果',{normal:normal.status,log,restored:restored.status})
console.log('PASS',log.length)
}finally{for(let f of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,f));fs.rmdirSync(dir)}
