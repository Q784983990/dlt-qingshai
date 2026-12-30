// Generate all draws in colex order by nested loops, without rank formulas
const {assert,ten,save,fs,one,size}=require('./inputs')
const sample=require('./R12_sample.json'),chosen={},N=324632
for(let x of one.values()){let key=[x.segment,x.structure,size(ten.get(x.issue).frontier.length)].join('/');chosen[key]??=x.issue}
assert.deepEqual(chosen,sample);assert(Object.keys(sample).length>=30)
let lo=new Uint32Array(N),hi=new Uint8Array(N),idx=0
for(let e=5;e<=35;e++)for(let d=4;d<e;d++)for(let c=3;c<d;c++)for(let b=2;b<c;b++)for(let a=1;a<b;a++){
 let v=2**(a-1)+2**(b-1)+2**(c-1)+2**(d-1)+2**(e-1)
 lo[idx]=v;hi[idx++]=Math.floor(v/4294967296)
}
assert.equal(idx,N)
function pop(v){v-=(v>>>1)&0x55555555;v=(v&0x33333333)+((v>>>2)&0x33333333);return (((v+(v>>>4))&0x0f0f0f0f)*0x01010101)>>>24}
function check(pools,u4,u5){
 let A=new Uint16Array(N),B=new Uint16Array(N),h=Array(pools.length+1).fill(0),g=h.slice()
 for(let p of pools){
 let mask=p.reduce((s,n)=>s+2**(n-1),0),l=mask|0,r=Math.floor(mask/4294967296)
 for(let i=0;i<N;i++){let j=pop(lo[i]&l)+pop(hi[i]&r);if(j>=4){A[i]++;if(j==5)B[i]++}}
 }
 for(let i=0;i<N;i++){
 if(((u4[i>>3]>>(i&7))&1)!=+(A[i]>0)||((u5[i>>3]>>(i&7))&1)!=+(B[i]>0))throw Error('set')
 h[A[i]]++;g[B[i]]++
 }
 return [h,g]
}
module.exports=(hist)=>{
let U=[4,5].map(k=>fs.readFileSync('R12_U'+k+'.bin')),result=[]
for(let [i,{issue,H4,H5}] of hist.entries()){
 let [a,b]=check(ten.get(issue).frontier,...U.map(x=>x.subarray(i*N/8,(i+1)*N/8)))
 assert.deepEqual(a,H4);assert.deepEqual(b,H5)
 result.push({issue,preselected:Object.values(sample).includes(issue),draws:N,histogramAndSetsMatch:true,L4:N-a[0],L5:N-b[0]})
}
save('independent_enumeration_check',{method:'direct intersection popcount',sample,result})
}
