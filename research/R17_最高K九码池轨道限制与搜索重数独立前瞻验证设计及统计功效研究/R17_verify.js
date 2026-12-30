const {read,plan,eq,near,sha,fs,path,assert}=require('./model'),cp=require('child_process')
process.chdir(__dirname)
function check(dir){
 const load=n=>JSON.parse(fs.readFileSync(path.join(dir,'R17_'+n+'.json')))
 function test(ok,code){if(!ok)throw Error(code)}
 let a=load('input_audit'),v=load('power_curves'),jobs=load('job_plan')
 test(a.range.join()==='17001,26147'&&a.valid===1486&&a.raw===1490,'boundary')
 test(sha(path.join(dir,'plan.json'))===a.planSHA256,'plan')
 test(sha(path.join(dir,'R17_前瞻登记规范.md'))==='63ca2f4ab691b18a8baa0d777dcb9ba903e5963246031ea9a62aa19fd30f700f','registration')
 test(v.length===77&&new Set(v.map(t=>t.spec.id)).size===77,'family')
 for(let [i,t] of v.entries()){
 let j=t.spec
 test(JSON.stringify(j)===JSON.stringify(jobs[i]),'job')
 test(t.alpha===plan.alpha[j.key],'alpha')
 test(Math.abs(t.params.achieved-j.target)<1e-12&&t.params.target===j.target,'target')
 test(t.curve.map(x=>x.N).join()===plan.looks.filter(n=>n<=j.limit).join(),'looks')
 let prev=0
 for(let x of t.curve){
 test(x.rawMean>=x.N&&x.avgInformative<=x.N&&x.avgInformative>=0&&x.zeroInformation>=0&&x.zeroInformation<=1,'information')
 for(let y of [x.fixed,x.sequential]){
 test(Number.isInteger(y.rejections)&&y.p===y.rejections/j.B&&y.p>=0&&y.p<=1,'rate')
 test(Math.abs(y.mcSE**2-y.p*(1-y.p)/j.B)<1e-15,'mcSE')
 for(let b of y.mc95)test(Math.abs(j.B*(b-y.p)**2-3.841458820694*b*(1-b))<1e-9,'Wilson')
 }
 test(x.sequential.p>=prev,'cumulative');prev=x.sequential.p
 }
 if(!j.target)test(prev<t.alpha,'null')
 }
 for(let s of load('sample_sizes')){
 let g=v.find(t=>t.spec.id===s.id).curve.filter(r=>r[s.method].rejections>=s.y*jobs[0].B)
 test(s.first===(g.length?Math.min(...g.map(x=>x.N)):null),'sample')
 }
 for(let m of load('mde')){
 let points=v.filter(t=>t.spec.key===m.key&&['main','mde'].includes(t.spec.kind)).map(t=>[t.spec.target,t.curve.find(x=>x.N===m.N)[m.method].p]).sort((x,y)=>x[0]-y[0])
 let u=points.find(x=>x[1]>=m.y)
 if(!u)test(m.estimate===null,'mde')
 else{let b=points[points.indexOf(u)-1],w=(m.estimate-b[0])/(u[0]-b[0]);test(w>=0&&w<=1&&Math.abs(w*u[1]+(1-w)*b[1]-m.y)<1e-10,'mde')}
 }
 let d=require('./summarize')(v)
 for(let [k,x] of Object.entries(d))test(k==='csv'?fs.readFileSync(path.join(dir,'R17_power_curve.csv'),'utf8')===x:JSON.stringify(load(k))===JSON.stringify(x),k)
 test(fs.readFileSync(path.join(dir,'R17_研究报告.md'),'utf8')===require('./report')(v,d),'report')
}
try{
 check(process.argv[2]||'.')
 if(!process.argv[2]){
 cp.execFileSync(process.execPath,['replay.js'],{stdio:'inherit'})
 if(fs.existsSync('SHA256SUMS.txt')){
 let lines=fs.readFileSync('SHA256SUMS.txt','utf8').trim().split(/\r?\n/)
 for(let l of lines){let [h,n]=l.split('  ');eq(sha(n),h.toLowerCase())}
 eq(lines.map(l=>l.split('  ')[1]).sort(),fs.readdirSync('.').filter(n=>n!=='SHA256SUMS.txt'&&fs.statSync(n).isFile()).sort())
 }
 }
 console.log('PASS')
}catch(e){console.error(e.message.slice(0,300));process.exit(2)}
