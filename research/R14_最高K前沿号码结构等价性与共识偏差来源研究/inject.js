const {fs,path,eq,assert,sha,read,lines}=require('./input')
const exec=require('child_process').spawnSync
function check(base,dir){
 let p=exec(process.execPath,[path.join(__dirname,'validate.js'),base,dir],{encoding:'utf8',maxBuffer:2**22})
 if(p.error||![0,2].includes(p.status))throw Error(p.stderr||String(p.error))
 return {...JSON.parse(p.stdout),status:p.status}
}
function inject(base,dir){
 let out=[]
 function test(name,key,field,fn,reason='VALUE',index=null,second=null){
 let file='R14_'+key+(index===null?'.json':'.jsonl'),target=path.join(dir,file),raw=fs.readFileSync(target,'utf8'),rows=index==null?null:raw.trim().split(/\r?\n/),x=JSON.parse(rows?rows[index]:raw),before=structuredClone(x)
 let change=fn(x)
 if(rows)rows[index]=JSON.stringify(x)
 fs.writeFileSync(target,rows?rows.join('\n')+'\n':JSON.stringify(x,null,2)+'\n')
 let result=check(base,dir),hash=sha(target);fs.writeFileSync(target,raw)
 let full=index===null?field:index+'.'+field,matched=result.status===2&&result.errors.some(e=>e.file===file&&e.field===full&&e.reason===reason)&&(!second||result.errors.some(e=>e.field===index+'.'+second))
 let get=(v,p)=>p.split('.').reduce((r,k)=>r?.[k],v),brief=v=>Array.isArray(v)&&v.length>12?{length:v.length,first:v[0],last:v.at(-1)}:v
 let t={id:out.length+1,name,file,field:full,original:brief(get(before,field)),modified:brief(get(x,field))??'deleted',sha256:hash,expected:reason,actual:result.errors,exit:result.status,intercepted:!!matched}
 out.push(t);assert(matched,JSON.stringify(t).slice(0,800))
 }
 let legal='legal_frontier',classes='equivalence_classes',pairs='equivalence_pairs',l4='L4_pair_details'
 test('遗漏合法五码',legal,'legalSets',x=>x.legalSets.pop(),'LENGTH',0)
 test('添加非法组合',legal,'legalSets',x=>x.legalSets.push([1,1,2,3,4]),'LENGTH',0)
 let first=k=>JSON.parse(fs.readFileSync(path.join(dir,'R14_'+k+'.jsonl'),'utf8').split('\n',1)[0])
 let i=first(pairs).rows.findIndex(r=>!r[7])
 test('不等价伪称等价',pairs,'rows.'+i+'.7',x=>x.rows[i][7]=true,'VALUE',0)
 test('错误拆类',classes,'classes',x=>{let a=x.classes[0].members.pop();x.classes.push({members:[a]})},'LENGTH',0)
 test('错误合类',classes,'classes',x=>x.classes[0].members.push(...x.classes.pop().members),'LENGTH',0)
 test('删除零共识记录',classes,'numbers',x=>x.numbers.splice(x.numbers.findIndex(t=>t.F==0),1),'LENGTH',0)
 test('篡改原前沿',legal,'frontier.0.0',x=>x.frontier[0][0]=35,'VALUE',0)
 test('错误K值',legal,'K',x=>x.K++,'VALUE',0)
 test('错误封闭性','frontier_symmetry','closed',x=>x.closed=!x.closed,'VALUE',0)
 test('错误类均值',classes,'classes.0.mean',x=>x.classes[0].mean+=.01,'VALUE',0)
 test('联动贡献','perwindow','between',x=>{x.between+=.1;x.within-=.1},'VALUE',0,'within')
 test('重复L4对',l4,'items',x=>x.items.push(x.items[0]),'LENGTH',0)
 test('遗漏L4对',l4,'items',x=>x.items.pop(),'LENGTH',0)
 test('错误共同核心分类','core_details','rows.0.type',x=>x.rows[0].type=x.rows[0].type=='K3'?'K1':'K3','VALUE',0)
 test('分段分母','segment_summary','early.valid',x=>x.early.valid++)
 test('错误区间','block_bootstrap','all.within.mean.ci95.0',x=>x.all.within.mean.ci95[0]++)
 test('篡改模拟p','conditional_reference','segments.all.uniform.within.twoSided',x=>x.segments.all['uniform.within'].twoSided=.8)
 test('重复检验ID','exploratory_tests','1.id',x=>x[1]=x[0],'DUPLICATE')
 test('动态期混入','perwindow','issue',x=>x.issue='26149','VALUE',1489)
 test('四元交集',pairs,'rows.0.4',x=>x.rows[0][4]++,'VALUE',0)
 test('修改交换K','swap_validation','rows.0.6',x=>x.rows[0][6]++,'VALUE',0)
 test('错误Holm','exploratory_tests','0.holm',x=>x[0].holm=.2)
 test('缺少汇总字段','consensus_asymmetry','all.pairCount',x=>delete x.all.pairCount,'MISSING')
 test('计数类型','core_classification','all.K3.hits',x=>x.all.K3.hits=String(x.all.K3.hits),'TYPE')
 let f='R14_研究报告.md',p=path.join(dir,f),old=fs.readFileSync(p,'utf8'),next=old.replace('33181','33182')
 fs.writeFileSync(p,next);let result=check(base,dir);fs.writeFileSync(p,old)
 eq(result.status,2);eq(result.errors,[{file:f,field:'report',reason:'REPORT'}])
 out.push({id:out.length+1,name:'报告数字',file:f,field:'report',original:33181,modified:33182,expected:'REPORT',actual:result.errors,exit:result.status,intercepted:true})
 return out
}
module.exports={inject,check}
