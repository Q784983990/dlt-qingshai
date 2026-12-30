const {input,read,eq,assert,templates,plan,near,sum}=require('./model'),{Worker}=require('worker_threads')
const {rows,audit}=input(true)
eq(audit,read('R17_input_audit.json'))
const jobs=require('./R17_run')(rows),v=read('R17_power_curves.json')
eq(jobs,read('R17_job_plan.json'));eq(v.length,77)
for(let [i,j] of jobs.entries()){
 let t=v[i],T=templates(rows,j.key,j.period)
 eq(t.spec,j);eq(t.templates,T.summary)
 let total=0
 for(let r of T.info){
 let a=r.values.map((x,k)=>Math.log(r.probs[k])+t.params.theta*x),m=Math.max(...a),b=a.map(x=>Math.exp(x-m))
 total+=sum(b.map((x,k)=>x*r.values[k]))/sum(b)
 for(let n of new Set([...plan.looks,...plan.anchors])){
 let l=Math.sqrt(-2*Math.log(t.alpha)/(n*templatesVar(j.key)))
 let z=sum(r.values.map((x,k)=>r.probs[k]*Math.exp(l*x)))
 assert(z>=1-1e-12&&isFinite(z))
 }
 }
 near(total/T.valid.length,j.target)
}
function templatesVar(key){return v.find(t=>t.spec.key===key).templates.variance}
let queue=jobs.slice().sort((a,b)=>b.limit-a.limit),done=0
for(let i=0;i<6;i++){
 let w=new Worker(require.resolve('./R17_run'),{workerData:rows})
 function next(){if(queue.length)w.postMessage(queue.shift());else w.terminate()}
 w.on('message',t=>{eq(t,v[jobs.findIndex(j=>j.id===t.spec.id)]);if(++done===jobs.length)console.log('PASS replay',done);next()});next()
}
require('./direct')(rows)
