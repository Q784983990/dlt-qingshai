const {dir,path,fs,eq,sha,assert,sum,seq,lines}=require('./base'),spawn=require('child_process').spawnSync
function check(ref,d){
 let p=spawn(process.execPath,[path.join(dir,'validate.js'),ref,d],{encoding:'utf8',maxBuffer:2**22})
 if(p.error||![0,2].includes(p.status))throw Error(String(p.error||p.stderr))
 return {...JSON.parse(p.stdout),exit:p.status}
}
function suite(ref,d){
 let tests=[]
 function test(name,file,field,change,index=null,code='VALUE',other=null){
 let filename='R15_'+file+(index===null?'.json':'.jsonl'),p=path.join(d,filename),text=fs.readFileSync(p,'utf8'),rows=index===null?null:text.trim().split('\n'),x=JSON.parse(rows?rows[index]:text)
 let pick=(v,k)=>k.replace('ge4.frontIdentity.twoSided','ge4@frontIdentity.twoSided').split('.').reduce((a,b)=>a?.[b.replace('@','.')],v),values=()=>structuredClone(other?[pick(x,field),pick(x,other)]:pick(x,field)),original=values()
 change(x)
 let modified=values()??{deleted:true};assert.notDeepEqual(modified,original)
 if(rows)rows[index]=JSON.stringify(x)
 fs.writeFileSync(p,rows?rows.join('\n')+'\n':JSON.stringify(x,null,2)+'\n')
 let result=check(ref,d),digest=sha(p);fs.writeFileSync(p,text)
 let full=k=>rows?index+'.'+k:k,match=k=>result.errors.some(e=>e.file==filename&&e.field==full(k)&&e.code==code)
 let ok=result.exit==2&&match(field)&&(!other||match(other))
 let rec={id:tests.length+1,name,file:filename,field:full(field),other:other?full(other):null,original,modified,modifiedSHA256:digest,expected:code,actual:result.errors,exit:result.exit,intercepted:ok}
 tests.push(rec);if(!ok)throw Error(JSON.stringify(rec).slice(0,1100))
 }
 let cls='frontier_classes',pool='pool_distributions',win='perwindow',fam='exploratory_tests',a=lines(d,'R15_frontier_classes.jsonl'),z=a.findIndex(x=>x.zeroActive.length>0),f=a[z],j=f.groups.findIndex(g=>g.includes(f.zeroActive[0]))
 test('删除零共识活跃成员',cls,'groups.'+j,x=>x.groups[j]=x.groups[j].filter(n=>n!=f.zeroActive[0]),z,'LENGTH')
 test('合并等价类',cls,'groups',x=>x.groups[0].push(...x.groups.pop()),0,'LENGTH')
 test('拆分等价类',cls,'groups',x=>x.groups.push([x.groups[0].pop()]),0,'LENGTH')
 test('占用合计错误',pool,'r.0',x=>x.r[0]++,0)
 test('轨道规模错误',pool,'size',x=>x.size++,0)
 let pp=lines(d,'R15_pool_distributions.jsonl'),pi=pp.findIndex(x=>x.probabilities.filter(p=>p>0).length>=2),[i,k]=seq(6).filter(n=>pp[pi].probabilities[n]>0)
 test('错误超几何概率，保留总和',pool,'probabilities.'+i,x=>{let y=x.probabilities[i]/2;x.probabilities[i]-=y;x.probabilities[k]+=y},pi,'VALUE','probabilities.'+k)
 test('概率和错误',pool,'probabilities.0',x=>x.probabilities[0]+=.02,0)
 test('期望错误',pool,'mean',x=>x.mean+=.2,0)
 for(let mode of ['equal','size']){
 function weights(x){let sumSize=sum(x.vectors.map(v=>v.size));return x.vectors.map(v=>mode=='equal'?1/x.vectors.length:v.size/sumSize)}
 let index=a.findIndex(x=>x.vectors.some((v,i)=>Math.abs(weights(x)[i]-v.weight)>.00001)),u=a[index],id=u.vectors.findIndex((v,i)=>Math.abs(weights(u)[i]-v.weight)>.00001)
 test(mode=='equal'?'向量错误等权':'轨道规模加权',cls,'vectors.'+id+'.weight',x=>{let w=weights(x);x.vectors.forEach((v,i)=>v.weight=w[i])},index)
 }
 let q=a[0],added
 for(let g of q.groups)for(let m of g)for(let n of g)for(let p of q.frontier)if(p.includes(m)&&!p.includes(n)){
 let swap=p.map(t=>t===m?n:t).sort((a,b)=>a-b)
 if(!q.frontier.some(t=>String(t)==String(swap)))added=swap
 }
 assert(added);test('将交换池并入正式前沿',cls,'frontier',x=>x.frontier.push(added),0,'LENGTH')
 test('篡改K',pool,'K',x=>x.K++,0)
 let ge4=lines(d,'R15_ge4_cases.jsonl'),idx=ge4.findIndex(t=>t.group=='G1'),g2=ge4.findIndex(t=>t.group=='G2')
 let filename='R15_ge4_cases.jsonl',p=path.join(d,filename),text=fs.readFileSync(p,'utf8')
 fs.writeFileSync(p,ge4.filter((_,i)=>i!=idx).map(t=>JSON.stringify(t)).join('\n')+'\n')
 let r=check(ref,d);fs.writeFileSync(p,text)
 assert(r.exit==2&&r.errors.some(e=>e.file==filename&&e.field=='rows'&&e.code=='LENGTH'))
 tests.push({id:tests.length+1,name:'删除原成功窗口',file:filename,field:'rows',original:ge4.length,removed:ge4[idx].issue,modified:ge4.length-1,expected:'LENGTH',actual:r.errors.slice(0,1),exit:r.exit,intercepted:true})
 test('数学机会冒充实际成功','ge4_cases','originalHits',x=>x.originalHits=1,g2)
 test('B1-S偏离Sstar',win,'scores.B1S.mean',x=>x.scores.B1S.mean++,0)
 test('联动篡改，保持总和',win,'diff.ge4.occupancy',x=>{x.diff.ge4.occupancy+=.1;x.diff.ge4.frontIdentity-=.1},0,'VALUE','diff.ge4.frontIdentity')
 test('分段分母','decomposition','early.validN',x=>x.early.validN++)
 test('错误模拟p','conditional_reference','segments.all.ge4.frontIdentity.twoSided',x=>x.segments.all['ge4.frontIdentity'].twoSided=.99)
 test('区间篡改','block_bootstrap','segments.all.metrics.ge4.frontIdentity.mean.ci95.0',x=>x.segments.all.metrics.ge4.frontIdentity.mean.ci95[0]++)
 test('重复ID',fam,'family.1.id',x=>x.family[1].id=x.family[0].id,null,'DUPLICATE')
 test('遗漏检验',fam,'family',x=>x.family.pop(),null,'LENGTH')
 test('错误Holm',fam,'family.0.holm',x=>x.family[0].holm=.99)
 test('混入动态期',win,'issue',x=>x.issue='26149',1489)
 test('缺失汇总','decomposition','all.validN',x=>delete x.all.validN,null,'MISSING')
 test('错误字段类型','decomposition','all.validN',x=>x.all.validN=String(x.all.validN),null,'TYPE')
 let md='R15_研究报告.md',m=path.join(d,md),old=fs.readFileSync(m,'utf8');fs.writeFileSync(m,old.replace('33181','33182'))
 r=check(ref,d);fs.writeFileSync(m,old);eq(r.exit,2);eq(r.errors,[{file:md,field:'report',code:'REPORT'}])
 tests.push({id:tests.length+1,name:'错误报告数字',file:md,field:'report',original:33181,modified:33182,expected:'REPORT',actual:r.errors,exit:r.exit,intercepted:true})
 return tests
}
module.exports={check,suite}


