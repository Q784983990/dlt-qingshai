const {fs,path,ck,put,get,file}=require('./io'),cp=require('child_process')
const row='逐期四码结果',f='四码覆盖与并列前沿',r='冻结规则核对'
const cases=[
 ['历史期号',row,'issue',17000,'rows.0.issue'],
 ['窗口',row,'window.0',16121,'rows.0.window.0'],
 ['目标结构',row,'target',13,'rows.0.target'],
 ['训练均值',r,'stats.45.mu',2,'rule.stats.45.mu'],
 ['R值',row,'R.15',4,'rows.0.R.15'],
 ['同分顺序',r,'ties','编码降序','rule.ties'],
 ['无候选',row,'noCandidate',false,'rows.389.noCandidate',389],
 ['缺字段',row,'four',undefined,'rows.0.keys'],
 ['未知字段',row,'extra',true,'rows.0.keys'],
 ['覆盖数',f,'C.0',7,'front.0.C.0'],
 ['度数和',f,'T.0',99,'front.0.T.0'],
 ['并列池',f,'tTop.0',22,'front.0.tTop.0'],
 ['最终四码',row,'four.3',11,'rows.0.four.3'],
 ['实开命中',row,'result.Y',2,'rows.0.result.Y'],
 ['随机参考标签','等预算统计','label','F1','H0.label'],
 ['累计差',row,'cumulative.delta.0',0,'rows.0.cumulative.delta.0'],
 ['分段','分段汇总','early.n',741,'groups.early.n'],
 ['未来数据',row,'issue',26148,'future',1489],
 ['报告数字','研究报告','完整中 2 共 125 期','完整中 2 共 126 期','report'],
 ['验收指纹','输入审计','verifier','0'.repeat(64),'audit.verifier']
]
function execute(){
 let tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'R21-')),log=[]
 function run(){return cp.spawnSync(process.execPath,['R21_独立验收程序.js',tmp],{encoding:'utf8'})}
 try{
 for(let n of ['研究计划','输入审计',r,row,f,'等预算统计','统计检验','区块重采样','分段汇总','研究报告'])fs.copyFileSync(file(n),path.join(tmp,path.basename(file(n))))
 let normal=run();ck(normal.status===0,normal.stderr)
 for(let [name,n,key,val,expected,i=0] of cases){
 let filename=path.basename(file(n)),p=path.join(tmp,filename),s=fs.readFileSync(p,'utf8'),lines=s.split('\n'),old
 if(n==='研究报告'){i=lines.findIndex(l=>l.includes(key));old=key;lines[i]=lines[i].replace(key,val)}
 else{
 let x=JSON.parse(lines[i]),parts=key.split('.'),k=parts.pop(),a=parts.reduce((v,j)=>v[j],x)
 old=Object.hasOwn(a,k)?a[k]:{absent:true}
 if(val===undefined)delete a[k];else a[k]=val
 lines[i]=JSON.stringify(x)
 }
 fs.writeFileSync(p,lines.join('\n'))
 let bad=run(),actual=bad.stderr.trim()
 fs.writeFileSync(p,s)
 let restored=run()
 ck(actual===expected&&bad.status===2&&restored.status===0,name+' '+actual+' '+restored.stderr)
 log.push({id:log.length+1,name,filename,line:i+1,key,old,value:val??{absent:true},expected,actual,exit:bad.status,restoreExit:restored.status,blocked:true})
 console.log('PASS',log.length,name)
 }
 let restored=run();ck(restored.status===0&&log.length===get('研究计划').injections,'total')
 put('异常注入结果',{normal:normal.status,log,restored:restored.status})
 }finally{for(let f of fs.readdirSync(tmp))fs.unlinkSync(path.join(tmp,f));fs.rmdirSync(tmp)}
}
module.exports={execute,cases}
if(require.main===module)execute()
