const {fs,path,check,file,put,get,sha,titles}=require('./输入'),cp=require('child_process')
const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'R20-')),log=[]
function run(){
 return cp.spawnSync(process.execPath,['R20_独立验收程序.js',tmp],{encoding:'utf8'})
}
function test(name,n,key,expected,fn,i=0){
 let f=path.basename(file(n)),p=path.join(tmp,f),src=fs.readFileSync(p,'utf8'),lines=src.split('\n'),old,value
 if(n==='研究报告'){old=key;value=fn(old);lines=src.replace(old,value).split('\n')}
 else if(key==='line'){
 old=JSON.parse(lines[i]);value=fn(lines,i)
 }else{
 let obj=JSON.parse(lines[i]),parts=key.split('.'),k=parts.pop(),a=parts.reduce((v,j)=>v[j],obj)
 old=Object.hasOwn(a,k)?structuredClone(a[k]):{absent:true}
 value=fn(a[k]);if(value===undefined){delete a[k];value={absent:true}}else a[k]=value
 lines[i]=JSON.stringify(obj)
 }
 fs.writeFileSync(p,lines.join('\n'))
 let r=run(),actual=r.stderr.trim()
 fs.writeFileSync(p,src)
 let recovery=run()
 check(r.status===2&&actual===expected&&recovery.status===0,name+' '+actual+' '+recovery.stderr)
 log.push({id:log.length+1,name,f,line:n==='研究报告'?null:i+1,key,old,value,expected,actual,exit:r.status,restoreExit:recovery.status,blocked:true})
 console.log('PASS',log.length,name)
}
try{
 for(let n of ['研究计划','输入审计',...titles,'逐期联合参考','联合差额分解','分段汇总','研究报告'])fs.copyFileSync(file(n),path.join(tmp,path.basename(file(n))))
 let normal=run();check(normal.status===0,normal.stderr)
 const w='逐期联合参考',[f,h,m,j,c]=titles,lines=fs.readFileSync(file(w),'utf8').trim().split('\n'),i=lines.findIndex(l=>!JSON.parse(l).common)
 test('历史期号',w,'issue','issue',()=>17000)
 test('空窗遗漏',w,'frontValid','empty flag',()=>true,i)
 test('空窗填零',w,'joint','empty filled',()=>({M0:{front:[1,0,0,0,0,0]}}),i)
 for(let n of [f,h])test(n+'分母',n,'states.0.den',n+'.states.0.den',x=>x+1)
 test('矩阵缺格',m,'cells','cell count',x=>x.slice(1))
 test('矩阵重复格',m,'cells.1','cell duplicate',()=>get(m).cells[0])
 test('边际错误',m,'rows.0',m+'.rows.0',x=>x+1)
 test('概率乘积',m,'cells.0.p',m+'.cells.0.p',x=>x+.01)
 test('指标包含',j,'J4.members','membership',x=>[0,...x])
 test('差额缩放','联合差额分解','all.M0.J4.scaled','scale.all.M0.J4.scaled',x=>x+1)
 test('实绩与参考标签互换',w,'joint','row1.joint.B0.label',x=>{let v=x.M0.label;x.M0.label=x.B0.label;x.B0.label=v;return x})
 test('去重',c,'overlap.43.union',c+'.overlap.43.union',x=>x+1)
 test('样本期数','分段汇总','all.common','summary.all.common',x=>x+1)
 test('逐期缺行',w,'line','line count',(l,j)=>{l.splice(j,1);return {deleted:true}},2)
 test('逐期重复',w,'line','duplicate or order',(l,j)=>{l[j]=l[j-1];return JSON.parse(l[j])},2)
 test('缺字段',w,'joint.M0.grid','row1.joint.M0.keys',()=>undefined)
 test('未知字段',w,'extra','row1.keys',()=>true)
 test('报告篡改','研究报告','21,425,712','report',()=> '21,425,711')
 test('未来混入',w,'issue','future',()=>26148,1489)
 let restored=run();check(restored.status===0&&log.length===get('研究计划').negativeTests,'test total')
 put('异常注入结果',{normal:normal.status,log,restored:restored.status})
}finally{for(let f of fs.readdirSync(tmp))fs.unlinkSync(path.join(tmp,f));fs.rmdirSync(tmp)}
