const {dir,fs,path,eq,assert,sha,lines,json,sum}=require('./base'),spawn=require('child_process').spawnSync
const seal=base=>require('crypto').createHash('sha256').update(JSON.stringify(fs.readdirSync(base).sort().map(n=>[n,sha(path.join(base,n))]))).digest('hex')
function check(base,d,lock){
 let p=spawn(process.execPath,[path.join(dir,'validate.js'),base,d,lock],{encoding:'utf8',maxBuffer:2**22})
 if(p.error||![0,2].includes(p.status))throw Error(String(p.error||p.stderr))
 return {...JSON.parse(p.stdout),exit:p.status}
}
function suite(base,d,lock){
 const results=[]
 function test(label,name,index,field,fn,code='VALUE',extra=null){
 let file='R16_'+name+(index==null?'.json':'.jsonl'),p=path.join(d,file),text=fs.readFileSync(p,'utf8'),rows=index==null?null:text.trim().split('\n'),v=JSON.parse(rows?rows[index]:text)
 let pick=k=>k.split('/').reduce((x,key)=>x?.[key],v),get=()=>structuredClone(extra?[pick(field),pick(extra)]:pick(field)),orig=get()
 fn(v);let modified=get()??{deleted:true};assert.notDeepEqual(orig,modified)
 if(rows)rows[index]=JSON.stringify(v)
 fs.writeFileSync(p,rows?rows.join('\n')+'\n':JSON.stringify(v,null,2)+'\n')
 let digest=sha(p),r=check(base,d,lock);fs.writeFileSync(p,text)
 let full=k=>'/'+(rows?index+'/':'')+k,has=k=>r.errors.some(x=>x.file==file&&x.field==full(k)&&x.code==code)
 let success=r.exit==2&&has(field)&&(!extra||has(extra))
 let y={id:results.length+1,label,file,field:full(field),extra:extra?full(extra):null,original:orig,modified,modifiedSHA256:digest,expected:code,actual:r.errors,exit:r.exit,intercepted:success}
 results.push(y);if(!success)throw Error(JSON.stringify(y).slice(0,1500))
 }
 let a='activeRows',v='vectors',w='perwindow',f='flow_summary',r='random_reference',t='exploratory_tests',s='conditional_support',read=n=>lines(d,'R16_'+n+'.jsonl')
 let idx=read(a).findIndex(x=>x.zeroActive.length),rows=read(w),p=rows.findIndex(x=>!x.empty&&x.scores.VE.mean!==x.scores.VO.mean),single=rows.findIndex(x=>x.L===1)
 test('遗漏活跃号码',a,0,'active',x=>x.active.pop(),'LENGTH')
 test('遗漏零共识活跃号码',a,idx,'groups/'+read(a)[idx].groups.findIndex(g=>g.includes(read(a)[idx].zeroActive[0])),x=>{let n=x.zeroActive[0];let i=x.groups.findIndex(g=>g.includes(n));x.groups[i]=x.groups[i].filter(y=>y!==n)},'LENGTH')
 test('混淆活跃和不活跃',a,0,'active/0',x=>[x.active[0],x.inactive[0]]=[x.inactive[0],x.active[0]],'VALUE','inactive/0')
 for(let [key,label] of Object.entries({m:'错误向量重数',O:'错误轨道规模',VE:'错误向量等权',VO:'错误轨道权重',VM:'错误搜索重数权重'}))test(label,v,0,key,x=>x[key]+=key=='m'||key=='O'?1:.1)
 test('错误 A9 分母',w,0,'A9/denom',x=>x.A9.denom++)
 test('交换 VE 与 VO',w,p,'scores/VE/mean',x=>[x.scores.VE,x.scores.VO]=[x.scores.VO,x.scores.VE],'VALUE','scores/VO/mean')
 for(let z of ['VM','VD'])test(z+' 偏离 R15',w,p,'scores/'+z+'/ge4',x=>x.scores[z].ge4+=.1)
 test('破坏单向量恒等式',w,single,'pmf/VE/0',x=>x.pmf.VE[0]+=.1)
 test('贡献联动保持总和',w,p,'delta/ge4/restriction',x=>{x.delta.ge4.restriction+=.1;x.delta.ge4.multiplicity-=.1},'VALUE','delta/ge4/multiplicity')
 let key='all.all/ge4/groups/lostOrbit/issues'
 test('重复机会分类',f,null,key+'/0',x=>x['all.all'].ge4.groups.lostOrbit.issues[0]=x['all.all'].ge4.groups.success.issues[0])
 test('遗漏机会分类',f,null,key,x=>x['all.all'].ge4.groups.lostOrbit.issues.pop(),'LENGTH')
 let h=read(s).findIndex(x=>x.fixedCount>2)
 test('错误条件权重',s,h,'conditionalSupport/0/1',x=>x.conditionalSupport[0][1]++)
 test('固定 h 而非 H',s,h,'conditionalSupport',x=>x.conditionalSupport=[[read(a)[h].h,x.fixedDenom]],'LENGTH')
 test('错误分段分母','decomposition',null,'early.multi/n',x=>x['early.multi'].n++)
 test('错误模拟 p',r,null,'all.all/tests/fixedH.ge4.restriction/p',x=>x['all.all'].tests['fixedH.ge4.restriction'].p=.9)
 test('错误区间','block_bootstrap',null,'all.all/metrics/ge4/multiplicity/mean/ci95/0',x=>x['all.all'].metrics.ge4.multiplicity.mean.ci95[0]++)
 test('重复 ID',t,null,'family/1/id',x=>x.family[1].id=x.family[0].id,'DUPLICATE')
 test('遗漏 ID',t,null,'family/0/id',x=>delete x.family[0].id,'MISSING')
 test('错误 Holm',t,null,'primary/0/holm',x=>x.primary[0].holm=.99)
 test('动态开奖混入',w,1489,'issue',x=>x.issue='26149')
 test('错误数据类型',w,0,'M',x=>x.M=String(x.M),'TYPE')
 test('遗漏向量边际概率',v,0,'p',x=>x.p.pop(),'LENGTH')
 test('错误集中度','diagnostics',0,'stats/VM/hhi',x=>x.stats.VM.hhi+=.1)
 let file='R16_研究报告.md',report=path.join(d,file),text=fs.readFileSync(report,'utf8')
 fs.writeFileSync(report,text.replace('33181','33182'));let result=check(base,d,lock);fs.writeFileSync(report,text)
 eq(result.exit,2);eq(result.errors,[{file,field:'/report',code:'REPORT'}])
 results.push({id:results.length+1,label:'篡改报告数字',file,field:'/report',original:33181,modified:33182,expected:'REPORT',actual:result.errors,exit:result.exit,intercepted:true})
 return results
}
module.exports={seal,check,suite}

