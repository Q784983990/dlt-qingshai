const {fs,path,dir}=require('./base')
module.exports=function run(dest,alt=false){
 function save(k,x,j=false){fs.writeFileSync(path.join(dest,'R16_'+k+(j?'.jsonl':'.json')),j?x.map(t=>JSON.stringify(t)).join('\n')+'\n':JSON.stringify(x,null,2)+'\n')}
 let data=require('./study')(alt)
 save('input_audit',data.audit)
 for(let k of ['activeRows','vectors','diagnostics','W'])save(k=='W'?'perwindow':k,data[k],true)
 console.log('Frozen reconstruction OK')
 let B=require('./blocks')(data.W,alt);save('block_bootstrap',B)
 console.log('Block calculations OK')
 let {results:R,moments}=require('./random')(data,alt)
 save('random_reference',R);save('conditional_support',moments,true)
 let s=require('./summaries')(data,R,B)
 save('decomposition',s.totals);save('search_bias',s.diagnosis);save('exploratory_tests',s.tests);save('flow_summary',s.flows)
 for(let k of ['ge4','eq5'])save(k+'_flow',data.V.map(w=>({issue:w.issue,segment:w.segment,level:w.level,H:w.H,a:w.a,L:w.L,...w.flow[k],scores:Object.fromEntries(Object.entries(w.scores).map(([t,x])=>[t,x[k]])),delta:w.delta[k],different:w.different[k]})),true)
 if(alt)require('./independent')(data,s,B,R,moments)
 if(fs.existsSync(path.join(dir,'report.js')))fs.writeFileSync(path.join(dest,'R16_研究报告.md'),require('./report')(s,B,R))
 return data.validation
}
if(require.main===module)module.exports(dir)
