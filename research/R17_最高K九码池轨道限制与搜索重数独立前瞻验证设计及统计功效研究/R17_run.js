const {isMainThread,Worker,parentPort,workerData}=require('worker_threads')
const {input,templates,save,plan,names,seq,obj,eq,assert,fs,root,path}=require('./model')
function jobs(rows){
 let tasks=[]
 for(let key of names){
 let x=templates(rows,key).summary
 function task(kind,period,multiple,block,limit,B,target){
 let id=[key,kind,period,multiple,block].join('.')
 let seed=(plan.seed+Math.imul(tasks.length+1,2654435761))>>>0
 tasks.push({id,key,kind,period,multiple,block,limit,B,seed,target})
 }
 for(let f of plan.effects)task('main','all',f,33,f<=.25?200000:f<=.5?100000:50000,10000,f*x.observed)
 for(let g of ['early','late'])task('period',g,1,33,g=='early'?10000:50000,10000,templates(rows,key,g).summary.observed)
 for(let b of plan.sensitivityLengths)for(let f of plan.sensitivityEffects)task('sensitivity','all',f,b,10000,5000,f*x.observed)
 task('feedback','all',0,33,10000,10000,0)
 for(let m of plan.mdeMultiples){
 if(plan.effects.includes(m))continue
 let y=m>100?.99999*x.ceiling:m*x.observed
 if(y<x.ceiling)task('mde','all',m>100?y/x.observed:m,33,10000,5000,y)
 }
 }
 return tasks
}
if(!isMainThread){
 const {simulate}=require('./engine')
 parentPort.on('message',spec=>parentPort.postMessage(simulate(workerData,spec)))
}else if(require.main===module){
 const {rows,audit}=input()
 save('input_audit',audit)
 let tasks=jobs(rows),result={},queue=tasks.slice().sort((a,b)=>b.limit-a.limit),done=0
 save('job_plan',tasks)
 const threads=Math.min(6,require('os').availableParallelism())
 for(let j=0;j<threads;j++){
 const w=new Worker(__filename,{workerData:rows})
 const next=()=>{if(queue.length)w.postMessage(queue.shift());else w.terminate()}
 w.on('error',e=>{throw e})
 w.on('message',v=>{
 result[v.spec.id]=v;done++
 if(done%10===0||v.spec.limit>10000)console.log(done,tasks.length,v.spec.id,v.curve.at(-1).sequential.p)
 if(done==tasks.length){save('power_curves',tasks.map(t=>result[t.id]));console.log('Power grid completed')}
 next()
 })
 next()
 }
}
module.exports=jobs
