const {fs,path,input,near,eq,plan,assert}=require('./input')
function run(dest,alt=false){
 const src=input(),buffers={},save=(k,x)=>fs.writeFileSync(path.join(dest,'R14_'+k+'.json'),JSON.stringify(x,null,2)+'\n')
 function emit(k,x){(buffers[k]??=[]).push(JSON.stringify(x))}
 save('input_audit',src.audit)
 let h=require('./history')(src,alt,emit)
 for(let [k,a] of Object.entries(buffers)){fs.writeFileSync(path.join(dest,'R14_'+k+'.jsonl'),a.join('\n')+'\n');delete buffers[k]}
 console.log('structure complete',alt)
 let B=require('./blocks')(h.W,h.paired,false)
 if(alt){
 let other=require('./blocks')(h.W,h.paired,true)
 function check(x,y){if(typeof x=='number'){near(x,y);return}if(x&&typeof x=='object'){eq(Object.keys(x),Object.keys(y));for(let k in x)check(x[k],y[k])}else eq(x,y)}
 check(B,other)
 }
 let {out,moments}=require('./simulate')(h.raw,alt)
 fs.writeFileSync(path.join(dest,'R14_reference_moments.jsonl'),moments.map(x=>JSON.stringify(x)).join('\n')+'\n')
 let s=require('./summary')(h,B,out)
 for(let [k,x] of Object.entries(s))save(k,x)
 if(alt)require('./independent')(h,s)
 console.log('simulation and aggregation complete')
 if(fs.existsSync(path.join(__dirname,'report.js')))fs.writeFileSync(path.join(dest,'R14_研究报告.md'),require('./report')(s))
}
module.exports=run
if(require.main===module)run(__dirname)
