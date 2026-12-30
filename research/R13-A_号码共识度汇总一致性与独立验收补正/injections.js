const {fs,path,sha,assert,eq}=require('./base'),{file,read}=require('./validate')
const spawn=require('child_process').spawnSync
function run(base,dir,digest){
 let proc=spawn(process.execPath,[path.join(__dirname,'validate.js'),base,dir,digest],{encoding:'utf8',maxBuffer:2**22})
 if(proc.error||![0,2].includes(proc.status))throw Error('Unexpected verifier failure '+String(proc.error||proc.stderr))
 let out=JSON.parse(proc.stdout)
 return {...out,status:proc.status}
}
function suite(base,dir,digest){
 let results=[],id=0
 const edit=(k,field,value,code='NUMBER',at=field)=>({k,field,value,code,at})
 const fam='exploratory_tests',q=read(dir,fam),inc=x=>x+1,two=q.findIndex(x=>x.p>q[0].p)
 function test(label,changes){
 let saved=new Map(),mutations=[],checks=[]
 for(let {k,field,value,code,at} of changes){
 let target=path.join(dir,file(k));if(!saved.has(target))saved.set(target,fs.readFileSync(target))
 let v=read(dir,k),keys=field.split('.'),last=keys.pop(),o=keys.reduce((a,b)=>a[b],v)
 assert(Object.hasOwn(o,last),field)
 let old=structuredClone(o[last]),next=typeof value=='function'?value(old):value
 if(next===undefined){if(Array.isArray(o))o.splice(+last,1);else delete o[last]}else o[last]=next
 assert.notDeepEqual(old,next)
 fs.writeFileSync(target,target.endsWith('.jsonl')?v.map(x=>JSON.stringify(x)).join('\n')+'\n':JSON.stringify(v,null,2)+'\n')
 mutations.push({file:file(k),field,original:old,modified:next===undefined?{deleted:true}:next,modifiedSHA256:sha(target)})
 checks.push({file:file(k),field:at,code})
 }
 let out=run(base,dir,digest)
 for(let [p,b] of saved)fs.writeFileSync(p,b)
 let correct=out.status===2&&!out.ok&&checks.every(c=>out.errors.some(y=>y.file==c.file&&c.field==y.field&&c.code==y.code))
 results.push({id:'I'+String(++id).padStart(2,'0'),label,mutations,expected:'REJECT',expectedAssertions:checks,actual:out.ok?'PASS':'REJECT',exitStatus:out.status,reason:out.errors,intercepted:correct})
 if(!correct)throw Error(JSON.stringify(results.at(-1)).slice(0,1800))
 }
 let six=[edit('segment_summary','all.S.mean.point',inc),edit('entry_internal_decomposition','all.BReference.twoSided',.88),edit('pair_summary','all.L4.high',x=>x+123),edit('density_relation','missed.expected',x=>x+.5),edit('linear_projection','coef.4.beta',x=>x+.1),edit(fam,'114',q[113],'DUPLICATE','114.id')]
 six.forEach((x,i)=>test('统筹复现 '+(i+1),[x]));test('六处联合',six)
 test('删除检验',[edit(fam,'114',undefined,'COUNT','length')])
 test('重复替代',[edit(fam,'1',q[0],'DUPLICATE','1.id')])
 test('调换不同 p 值',[edit(fam,'0',q[two],'ORDER','1.p'),edit(fam,String(two),q[0],'ORDER','1.p')])
 test('原始 p',[edit(fam,'0.p',.75,'SOURCE')])
 test('校正 p',[edit(fam,'0.holm',.9,'HOLM')])
 test('外来 ID',[edit(fam,'0.id','other.block.B','UNKNOWN')])
 test('混入主检验',[edit(fam,'0.id','all.sim.D','PRIMARY')])
 test('缺少字段',[edit('segment_summary','all.S.mean.point',undefined,'MISSING')])
 test('类型错误',[edit('pair_summary','all.L4.high',String,'TYPE')])
 test('条件模拟方向',[edit('conditional_reference','segments.all.G41.observedMean',x=>-x)])
 test('参考校准',[edit('reference_check','early.S5.analyticSD',inc)])
 test('条件模拟区间',[edit('conditional_reference','segments.early.S5.reference95.0',inc)])
 test('高命中汇总',[edit('highhit_windows','0.summary.core',inc)])
 test('漏选汇总',[edit('G41_cases','0.summary.missedMean',inc)])
 test('全中汇总',[edit('fullhit_cases','0.summary.successMean',inc)])
 test('有效分母',[edit('consensus_strata','all.C6.windows',inc)])
 test('重采样均值',[edit('block_bootstrap','early.condS5.mean.bootstrapMean',inc)])
 test('错误共识',[edit('consensus_details','0.C',inc)])
 test('错误配对',[edit('pair_details','0.rows.0.1',inc)])
 test('混入动态期',[edit('perwindow','1489.issue','26149','VALUE')])
 test('联动改动保持加和',[edit('perwindow','0.A',inc),edit('perwindow','0.B',x=>x-1)])
 test('篡改号码',[edit('fullhit_cases','0.fullSuccess.0.pool.0',36)])
 test('重复成功池',[edit('fullhit_cases','0.fullSuccess',x=>x.concat([x[0]]),'LENGTH')])
 test('删除成功池',[edit('fullhit_cases','0.fullSuccess',()=>[],'LENGTH')])
 test('时间错序',[edit('perwindow','0.issue','17002','VALUE'),edit('perwindow','1.issue','17001','VALUE')])
 let zero=read(dir,'consensus_details').findIndex(x=>x.F===0)
 test('删除零共识号码',[edit('consensus_details',String(zero),undefined,'LENGTH','')])
 test('区块区间',[edit('block_bootstrap','all.D.mean.ci95.0',inc)])
 return results
}
module.exports={run,suite}
