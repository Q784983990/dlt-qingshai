const {fs,path,dir,plan,near,eq}=require('./base')
function run(dest,alt=false){
 const save=(k,x,j=false)=>fs.writeFileSync(path.join(dest,'R15_'+k+(j?'.jsonl':'.json')),j?x.map(t=>JSON.stringify(t)).join('\n')+'\n':JSON.stringify(x,null,2)+'\n')
 let data=require('./study').build(alt)
 console.log('Frozen identities OK',data.V.length,data.allPools.length)
 save('input_audit',data.audit);save('frontier_classes',data.details,true);save('pool_distributions',data.allPools,true);save('perwindow',data.W,true)
 for(let k of ['ge4','eq5'])save(k+'_cases',data.cases[k],true)
 let {conditional,moments}=require('./random')(data,alt)
 save('conditional_reference',conditional);save('reference_moments',moments,true)
 console.log('Conditional draws OK')
 let block=require('./blocks')(data.W,false)
 if(alt){
 let independently=require('./blocks')(data.W,true)
 function compare(a,b){if(typeof a=='number')near(a,b);else if(a&&typeof a=='object'){eq(Object.keys(a),Object.keys(b));for(let k in a)compare(a[k],b[k])}else eq(a,b)}
 compare(block,independently)
 }
 save('block_bootstrap',block)
 let {results,groups,tests}=require('./aggregate')(data,block,conditional)
 save('decomposition',results);save('opportunity_groups',groups);save('exploratory_tests',tests)
 if(alt)require('./independent')(data,results,groups,tests,block,conditional)
 if(fs.existsSync(path.join(dir,'report.js')))fs.writeFileSync(path.join(dest,'R15_研究报告.md'),require('./report')(results,groups,tests,block,conditional,data.cases))
 return data.checks
}
module.exports=run
if(require.main===module)run(dir)
