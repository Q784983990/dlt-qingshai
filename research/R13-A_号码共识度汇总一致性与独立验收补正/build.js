const {path,original,input}=require('./base')
module.exports=()=>{
 let {src,inputs}=input(),data=require('./derive')(src)
 console.log('Frozen input reconstruction done')
 let ref=require(path.join(original,'condition.js')).simulate(data.v,data.pre,data.pools)
 console.log('Replay done')
 let {audit,cal}=require('./moments')(data,ref),B=require('./resample')(data.W)
 let expected=require('./aggregate')(data,ref,cal,B,src)
 return {inputs,audit,expected}
}
