const {fs,check,seq,sum,raw,get,titles,ids,names,segments,sha,file}=require('./输入')
const reconstruct=require('./R20_独立复算程序')
function compare(x,y,path,tol=1e-11){
 if(typeof y==='number'){
 let d=Number.isInteger(y)&&(/(issue|num|den|Draw|Pool|Cover|pools|cover|union|both|members|raw|common|frontValid|empty|columns|rows)/.test(path))?0:tol
 if(path.includes('.none.'))d=Math.abs(y)*1e-10
 check(Number.isFinite(x)&&Math.abs(x-y)<=d,path)
 }else if(y===null||typeof y!=='object')check(x===y,path)
 else{
 check(x&&typeof x==='object'&&Array.isArray(x)===Array.isArray(y),path)
 check(Object.keys(x).length===Object.keys(y).length&&Object.keys(y).every(k=>Object.hasOwn(x,k)),path+'.keys')
 for(let k of Object.keys(y))compare(x[k],y[k],path+'.'+k,tol)
 }
}
function json(n){
 let s=raw(n).trimEnd(),v=JSON.parse(s)
 check(JSON.stringify(v)===s,n+' canonical')
 return v
}
function run(){
 let {math,rows,summary,dec,audit}=reconstruct()
 compare(json('输入审计'),audit,'audit')
 let a=titles.map(json),[F,H,Q,J,C]=a
 check(Q.cells.length===18,'cell count')
 check(new Set(Q.cells.map(t=>t.x*3+t.y)).size===18,'cell duplicate')
 for(let [i,c] of Q.cells.entries()){
 check(c.x===Math.floor(i/3)&&c.y===i%3,'cell order')
 check(c.num===F.states[c.x].num*H.states[c.y].num,'cell product')
 }
 for(let j of ids)check(J[j].members.join()===math[3][j].members.join(),'membership')
 titles.forEach((n,i)=>compare(a[i],math[i],n))
 let lines=raw('逐期联合参考').split('\n')
 if(lines.at(-1)==='')lines.pop()
 check(lines.length===1490,'line count')
 let prev=0
 for(let [i,s] of lines.entries()){
 let w=JSON.parse(s),z=rows[i]
 check(JSON.stringify(w)===s,'row canonical')
 check(w.issue<=26147,'future')
 check(w.issue>prev,'duplicate or order');prev=w.issue
 check(w.issue===z.issue,'issue')
 check(w.frontValid===z.frontValid&&w.common===z.common,'empty flag')
 if(!w.common)check(w.joint===null,'empty filled')
 compare(w,z,'row'+(i+1))
 }
 let agg=json('分段汇总'),d=json('联合差额分解')
 compare(agg,summary,'summary',1e-8)
 compare(d,dec,'scale',1e-8)
 for(let g of segments)for(let k of names)for(let j of ids){
 let r=d[g][k][j]
 check(Math.abs(r.frontDelta*r.backP-r.jointDelta)<1e-8,'identity')
 }
 let md=raw('研究报告')
 check(md===require('./报告')(),'report')
 for(let x of [math[4].draws,math[4].pools,math[4].cover])check(md.includes(x.toLocaleString('en-US')),'report space')
 for(let x of [...math[2].cells,...Object.values(math[3])])check(md.includes(x.fraction)&&md.includes((x.p*100).toFixed(8)+'%'),'report probability')
 for(let g of segments)for(let k of names){
 let line=[g,k,...ids.map(j=>summary[g].objects[k].J[j].toFixed(5))].join('|')
 check(md.includes(line),'report J')
 }
 check(md.includes(dec.all.M0.J4.scaled.toFixed(6))&&md.includes('前区历史实绩＋后区条件随机期望'),'report attribution')
}
module.exports=run
if(require.main===module)try{run();console.log('PASS')}catch(e){console.error(e.message.slice(0,200));process.exit(2)}
