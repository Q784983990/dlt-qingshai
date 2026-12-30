const {paths,commands,sha,tree,fingerprints}=require('./复现'),fs=require('fs'),meta=require('./目录口径')
const plan=require('./R22_研究计划.json'),archives=require('./R22_旧包核对.json')
const entries=Object.keys(meta),focus=plan.priority,write=(name,x)=>fs.writeFileSync('R22_'+name+'.json',JSON.stringify(x,null,2)+'\n')
let ratings={'R11':'历史综合B（阶段终评）','R11-A':'历史综合B（阶段终评）','R11-A.1':'历史综合B（阶段终评）',R13:'原版综合B；补正后阶段综合A','R13-A':'阶段综合A',R14:'历史描述A',R15:'历史归因A；工程A−',R16:'历史归因A',R18:'工程A；历史描述A','R19-A':'A'}
let review={'R11':'R12任务书','R12':'R13任务书','R13':'R13-A补正通知与R14任务书','R14':'R15任务书','R15':'R16任务书','R16':'R17任务书','R18':'R19任务书','R19':'R20任务书'}
let index=[],audit=[]
if(entries.length!==plan.units||entries.length!==Object.keys(paths).length)throw Error('inventory')
for(let study of entries){
 let p=paths[study],root=p+'/',n=Number(study.slice(1,3)),group=study.slice(0,3),all=fingerprints(p)
 let list=Object.keys(all).filter(f=>!f.startsWith('独立复算/')&&!f.endsWith('.zip')),find=re=>list.find(f=>re.test(f)),rel=f=>f?root+f:null
 let report=find(/报告\.md$|验收说明\.md$|修正说明\.md$/),instructions=find(/^运行说明.md$/)||report,manifest=find(/^SHA256SUMS.txt$/),pl=find(/^(plan|R\d+_研究计划)\.json$/),zip=study==='R12-A'?rel(Object.keys(all).find(x=>x.endsWith('.zip'))):fs.existsSync(p+'.zip')?p+'.zip':null
 let ap=archives[study],zipSHA256=zip?sha(zip):null
 if((ap?.zipSHA256??null)!==zipSHA256)throw Error(study+' zip')
 let text=fs.readFileSync(rel(report),'utf8'),version=text.slice(0,120).match(/2026-12-\d\d/)?.[0]||null
 let time=pl?JSON.parse(fs.readFileSync(rel(pl))).frozenUTC||null:null
 let [conclusion,lim,refs,subset]=meta[study],rating=ratings[study]||null
 let valid=n<=17||n===20?1486:1490
 let status=n<=17?'阶段结项':n<=19?'正式结项':'已交付，独立评级与结项未明示'
 let tag=n===17?'功效情景':n===20?'历史前区＋H0条件期望':n===21?'冻结F1历史实绩对H0期望':n===19?'滚动历史回放':n===18?'后区数学描述':'前区历史描述'
 let a=JSON.parse(fs.readFileSync('复现记录/'+study+'.json'))
 if(tree(all)!==a.before||JSON.stringify(a.entry)!==JSON.stringify(commands[study]))throw Error(study+' changed')
 let count=0
 if(manifest)for(let line of fs.readFileSync(rel(manifest),'utf8').trim().split(/\r?\n/)){
 let [h,f]=line.split('  ');if(all[f.replaceAll('\\','/')]!==h.toLowerCase())throw Error(study+f);count++
 }
 let main=commands[study][0]
 let files=list.map(f=>({path:rel(f),bytes:fs.statSync(rel(f)).size,sha256:all[f]}))
 index.push({study,title:study==='R12-A'?'最高K前沿机会空间与覆盖密度独立复算':p.slice(p.indexOf('_')+1),priority:focus.includes(study),path:p,zip,zipSHA256,manifest:rel(manifest),manifestSHA256:all[manifest]||null,plan:rel(pl),planSHA256:all[pl]||null,verifier:rel(main),verificationSteps:commands[study].map(rel),instructions:rel(instructions),status,closed:n<=19?true:null,rating,reviewSource:review[group]||'统筹方阶段通知，未明示事项留空',historyRange:plan.range,rawWindows:1490,validWindows:valid,analysisWindows:subset||valid,frontEmpty:n<=17||n===20?plan.empty:[],freezeTime:time,freezeSource:time?(study==='R19-A'?'沿用R19研究计划时刻':'研究计划 frozenUTC'):'未见明确冻结时刻',reportDate:version,inputScope:n<=17?'前区冻结历史；训练依据07034—16154，动态记录不扩样':n===20?'前区1486与后区1490交集1486':n===21?'07034—16154训练参数，1490回放，1488出号':'后区完整1490，不继承前区空窗',dependencies:refs?refs.split(' '):[],outputs:files,report:rel(report),label:tag,conclusion,limitations:lim+' 不推断未来能力。',reproduction:a.state})
 let archivedChecks=null
 if(!main){
 let f=find(/_(final_)?audit\.json$/),v=JSON.parse(fs.readFileSync(rel(f)))
 let ok=study==='R01'?v.checks.length===1486&&!v.violations.length&&v.checks.every(x=>x.ok):
 study==='R02'?v.checked===1486&&!v.violations.length:
 study==='R02-A'?v.records&&v.dedupPeriods&&v.missingCount&&v.completionSetsPerRecord:
 study==='R03'?v.layerComplete&&v.inclusionOk&&v.counts.actualIssues===28:
 study==='R03-A'?v.c3SetAndRoleOk:
 study==='R04'?v.scale.windows===1490&&v.scale.valid===1486&&v.freezeChecks.pathHits===11:
 Object.values(v.checks).every(x=>x===true)
 archivedChecks={file:rel(f),sha256:all[f],storedChecksConsistent:ok}
 if(!ok)throw Error(study+' stored checks')
 }
 let note=study==='R11-A.1'?'T11取值时中断，前10项执行到返回，计划26项，未生成完整结果。':study==='R11'||study==='R11-A'?'原有部分注入未按预定断言拦截。':study==='R12'?'原入口不含后续完整枚举，另见R12-A。':study==='R12-A'?'原包与目录仅R12_final_audit.json不同，节点版本、时间及目录版多列report.js指纹。':study==='R19-A'?'仅执行正式独立验收和30项负测，归档终验未运行。':!main?'未运行研究生成器，未提供独立验收入口。':'仅执行校验，不以复现替代统筹结论。'
 audit.push({...a,archivedChecks,tests:study==='R11-A.1'?10:a.tests??(main?0:null),testScope:study==='R11-A.1'?'部分执行':a.tests?'原程序负测':'无独立负测记录',restoreStatus:a.restore===0?'恢复退出0':!main?'不适用':a.exit!==0?'未完整通过':'未单列恢复退出码',manifestCount:count,archive:ap,unchanged:true,note})
}
let support='..'+'/DLT-V8.1-ChatGPT研究交接版/',refs=['02_五档划分与动作定义.md','03_结构选型与完整路径算法.md','04_前区九码筛选与优化算法.md',...['frozen.json','replay.py','replay.jsonl','P4_inputs.npz','original/records.jsonl'].map(f=>'data/review_v8/'+f)].map(f=>({path:support+f,sha256:sha(support+f)}))
write('研究总索引',index)
write('复现审计',{units:index.length,verified:audit.filter(x=>x.exit===0).length,failed:audit.filter(x=>x.exit!==0&&x.exit!==null).map(x=>x.study),archiveOnly:audit.filter(x=>x.exit===null).map(x=>x.study),support:refs,records:audit})
console.log(index.length,audit.filter(x=>x.exit===0).length,audit.filter(x=>x.exit!==0).map(x=>x.study))

