const fs=require('fs'),path=require('path'),crypto=require('crypto')
process.chdir(__dirname)
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),sha=f=>hash(fs.readFileSync(f)),ok=(b,c)=>{if(!b)throw Error(c)}
const locks={'研究计划':'4abfec21547221e643dda6e25d7a8ac5d8985a86bc288bccda858e51ea7d1dda','研究总索引':'ef2ac7629461b3789dc07958b7447af7c159568f67f602ef47668ce39802fc18','复现审计':'f42c80bde823c1d8fce65b8756301bdc72078a771718b2dc4d761f2261712a05','旧包核对':'233dd4ae17f87785c38fe15a8e9392c10a39d536a3928eb9dcff86fff7aeac83','标准登记与复盘模板':'602aa53f8b4c9d98cf3bee7bed27af6cb21960dff9a3a7c999836ff3de81012d','最终执行手册':'71e5cdcb1d0b5d6cdeac21ea95956235e04a88c5de9b90f49a1c3c69ab18628f'}
let fields='study title priority path zip zipSHA256 manifest manifestSHA256 plan planSHA256 verifier verificationSteps instructions status closed rating reviewSource historyRange rawWindows validWindows analysisWindows frontEmpty freezeTime freezeSource reportDate inputScope dependencies outputs report label conclusion limitations reproduction'.split(' ').sort()
function verify(base=__dirname){
 let src=k=>path.join(base,'R22_'+k+(k==='最终执行手册'?'.md':'.json')),load=k=>JSON.parse(fs.readFileSync(src(k),'utf8'))
 for(let k of Object.keys(locks))ok(fs.existsSync(src(k)),'missing '+k)
 let I=load('研究总索引'),a=load('复现审计'),p=load('研究计划'),z=load('旧包核对'),m=fs.readFileSync(src('最终执行手册'),'utf8'),t=load('标准登记与复盘模板')
 let ids=new Set(I.map(x=>x.study))
 ok(I.length===36&&ids.size===36&&Array.from({length:21},(_,i)=>'R'+String(i+1).padStart(2,'0')).every(x=>ids.has(x)),'inventory')
 ok(p.units===36&&p.tests===24&&p.range.join()==='17001,26147','plan')
 let ratings={'R13-A':'阶段综合A',R14:'历史描述A',R15:'历史归因A；工程A−',R18:'工程A；历史描述A','R19-A':'A'}
 let entry={'R13-A':'R13A_verify.js',R14:'R14_verify.js',R15:'R15_verify.js',R16:'R16_verify.js',R17:'R17_verify.js',R18:'R18_独立验收程序.js','R19-A':'R19_独立验收程序.js',R20:'R20_终验.js',R21:'R21_终验.js'}
 let af=a.records
 ok(af.length===36&&a.verified===23&&a.failed.join()==='R11,R11-A,R11-A.1'&&a.archiveOnly.length===10,'audit counts')
 for(let [i,x] of I.entries()){
 let id=x.study,n=+id.slice(1,3),r=af[i]
 ok(Object.keys(x).sort().join()===fields.join(),'fields')
 ok(/^\.\.\/R[^/]+(\/独立复算)?$/.test(x.path)&&fs.existsSync(x.path)&&fs.statSync(x.path).isDirectory(),'directory')
 ok(x.historyRange.join()==='17001,26147'&&x.rawWindows===1490,'range')
 ok(x.validWindows===([18,19,21].includes(n)?1490:1486)&&x.analysisWindows<=x.validWindows,'windows')
 ok(x.frontEmpty.join()===([18,19,21].includes(n)?'':'21046,22043,25002,26147'),'empties')
 ok(x.closed===(n<=19?true:null)&&x.status===(n<=17?'阶段结项':n<=19?'正式结项':'已交付，独立评级与结项未明示'),'status')
 if(id in ratings)ok(x.rating===ratings[id],'rating')
 ok(x.priority===p.priority.includes(id)&&x.dependencies.every(k=>ids.has(k)&&k!==id),'dependencies')
 ok(x.verifier===(x.verificationSteps[0]??null)&&x.verificationSteps.map(f=>path.basename(f)).join()===r.entry.join()&&(!entry[id]||x.verifier===x.path+'/'+entry[id]),'entry')
 if(id==='R19-A')ok(!x.verificationSteps.some(v=>v.endsWith('/终验.js')),'obsolete')
 ok(x.conclusion.length>=8&&x.limitations.includes('不推断未来能力'),'conclusion')
 if(id==='R20')ok(x.label==='历史前区＋H0条件期望'&&x.conclusion.includes('条件期望'),'H0')
 if(id==='R21')ok(x.conclusion.includes('F1未通过'),'F1')
 ok(x.outputs.every(o=>o.path.startsWith(x.path+'/')&&!o.path.slice(x.path.length+1).includes('..')&&fs.existsSync(o.path)),'output path')
 ok(x.zipSHA256===(z[id]?.zipSHA256??null),'zip hash')
 for(let k of ['manifest','plan'])ok(x[k]===null?x[k+'SHA256']===null:x.outputs.some(o=>o.path===x[k]&&o.sha256===x[k+'SHA256']),k+' hash')
 ok(r.study===id&&r.state===x.reproduction&&r.exit===(a.failed.includes(id)?1:a.archiveOnly.includes(id)?null:0),'exit')
 if(a.archiveOnly.includes(id))ok(r.archivedChecks.storedChecksConsistent&&x.verifier===null,'stored')
 if(x.priority)ok(r.tests===({'R13-A':34,R14:25,R15:26,R16:29,R17:13,R18:20,'R19-A':30,R20:20,R21:20})[id]&&r.restore===0,'recovery')
 }
 ok(t.activated===false&&t.mode==='TEMPLATE_ONLY'&&!('Y' in t.PRE)&&t.POST.observed.Y===null&&t.POST.reference.label==='CONDITIONAL_EXPECTATION','template')
 for(let term of ['P4 → P0 → M0','NO_PATH','ACTIVE_LT_9','空窗不补号','495','756','3X＋Y','H0 解析期望不是真实后区命中','停止后区结构','历史归因不代表已验证的未来能力','26148、26149','禁止回填'])ok(m.includes(term),'manual '+term)
 for(let [k,h] of Object.entries(locks))ok(sha(src(k))===h,'locked '+k)
 const digests=new Map()
 function digest(f){if(!digests.has(f))digests.set(f,sha(f));return digests.get(f)}
 for(let [i,x] of I.entries()){
 let r=af[i],old=JSON.parse(fs.readFileSync('复现记录/'+x.study+'.json','utf8'))
 ok(old.exit===r.exit&&old.final===r.final&&old.before===r.before&&JSON.stringify(old.steps)===JSON.stringify(r.steps),'replay record')
 let disk=fs.readdirSync(x.path,{recursive:true,withFileTypes:true}).filter(d=>d.isFile()).map(d=>path.relative(x.path,path.join(d.parentPath,d.name)).replaceAll('\\','/')).sort()
 let map=Object.fromEntries(disk.map(f=>[f,digest(x.path+'/'+f)]))
 ok(hash(JSON.stringify(map))===r.before,'source tree')
 for(let o of x.outputs)ok(fs.statSync(o.path).size===o.bytes&&digest(o.path)===o.sha256,'output digest')
 for(let f of [...x.verificationSteps,x.report,x.instructions])ok(x.outputs.some(o=>o.path===f),'file')
 if(x.zip)ok(digest(x.zip)===x.zipSHA256,'archive')
 if(x.manifest){
 let lines=fs.readFileSync(x.manifest,'utf8').trim().split(/\r?\n/)
 ok(r.manifestCount===lines.length&&lines.every(l=>{let [h,f]=l.split('  ');return map[f.replaceAll('\\','/')]===h.toLowerCase()}),'manifest')
 }
 }
 for(let ref of a.support)ok(digest(ref.path)===ref.sha256,'support')
 return {studies:I.length,files:I.reduce((n,x)=>n+x.outputs.length,0),archives:I.filter(x=>x.zip).length,verified:a.verified,failed:a.failed,archiveOnly:a.archiveOnly.length}
}
module.exports=verify
if(require.main===module)try{console.log('PASS',verify(process.argv[2]))}catch(e){console.error(e.message);process.exit(2)}

