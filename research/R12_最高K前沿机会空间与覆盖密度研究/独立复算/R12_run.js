const {a,r,orig,one,ten,eleven,details,high,audit,size,save,assert,fs}=require('./inputs')
const N=324632,rows=[],hist=[],spaces=[],front=[],full=[],near=(x,y)=>assert(Math.abs(x-y)<1e-10)
let C=Array.from({length:36},(_,n)=>[1,n,n*(n-1)/2,n*(n-1)*(n-2)/6,n*(n-1)*(n-2)*(n-3)/24,n*(n-1)*(n-2)*(n-3)*(n-4)/120])
function rank(a,b,c,d,e){return a-1+C[b-1][2]+C[c-1][3]+C[d-1][4]+C[e-1][5]}
function enumerate(pools){
 let A=new Uint16Array(N),B=new Uint16Array(N)
 for(let P of pools){
 for(let i=0;i<6;i++)for(let j=i+1;j<7;j++)for(let h=j+1;h<8;h++)for(let t=h+1;t<9;t++){
 let a=P[i],b=P[j],c=P[h],d=P[t]
 for(let x=1;x<=35;x++){
 if(P.includes(x)){if(x>d){let u=rank(a,b,c,d,x);A[u]++;B[u]++}continue}
 A[x<a?rank(x,a,b,c,d):x<b?rank(a,x,b,c,d):x<c?rank(a,b,x,c,d):x<d?rank(a,b,c,x,d):rank(a,b,c,d,x)]++
 }}}
 return [A,B]
}
let bits=[4,5].map(()=>Buffer.alloc(N/8*one.size)),idx=0
for(let [i,{issue,P4,actual}] of r.entries()){
 let segment=+issue<=21150?'early':'late',structure=a.structure.readInt32LE(i*4),path=Array.from(new Int8Array(a.path.buffer,a.path.byteOffset+i*5,5)),start=a.ptr.readInt32LE(i*4),end=a.ptr.readInt32LE(i*4+4),candidateCount=end-start
 let w={issue,segment,structure,path,candidateCount,actual};rows.push(w)
 assert.equal(structure,P4.structure);assert.equal(candidateCount,P4.one_size)
 if(!candidateCount){w.empty=true;continue}
 let x=one.get(issue),f=ten.get(issue),pools=f.frontier,M=pools.length,m0Pool=x.m0Pool,hit=p=>p.filter(n=>actual.includes(n)).length,m0Hit=hit(m0Pool)
 let activeCount=new Set(a.nums.subarray(start*5,end*5)).size
 assert.deepEqual(path,x.path);assert.deepEqual(m0Pool,f.m0);assert.equal(activeCount,x.active)
 Object.assign(w,{activeCount,Kmax:f.m,searchType:x.exactSearch?'exact':'heuristic',frontierSize:M,size:size(M),m0Pool,m0Hit})
 front.push({...w,pools})
 let H={issue},S={issue,offsetBytes:idx*N/8},J=enumerate(pools)
 for(let u=0;u<N;u++)if(J[1][u]>J[0][u]||J[0][u]>M)throw Error(issue)
 for(let k of [4,5]){
 let z=J[k-4],h=Array(M+1).fill(0),buf=bits[k-4],cnt=k==4?3402:126,b=cnt/N
 for(let u=0;u<N;u++){h[z[u]]++;if(z[u])buf[S.offsetBytes+(u>>3)]|=1<<(u&7)}
 H['H'+k]=h
 let L=N-h[0],q=L/N,total=h.reduce((s,n,j)=>s+n*j,0),d=total/M/L,j=z[rank(...actual)],s=j/M,I=+(j>0),Y=+(m0Hit>=k)
 assert.equal(h.reduce((a,b)=>a+b),N);assert.equal(total,M*cnt);near(q*d,b);near(d,b/q)
 let frac=n=>({count:n,share:n/L}),quant=p=>{let t=0;return h.findIndex((v,i)=>i&&(t+=v)>=p*L)/M}
 S['k'+k]={L,q,d,meanJ:total/L,maxJ:h.findLastIndex(n=>n),single:frac(h[1]),multiple:frac(L-h[1]),halfOrMore:frac(h.slice(Math.ceil(M/2)).reduce((a,b)=>a+b)),all:frac(h[M]),densityQuantiles:[.05,.25,.5,.75,.95].map(quant)}
 let vals={L,q,d,J:j,s,I,Y,G:'G'+k+(!I?0:!Y?1:j<M?2:3),residual:I-q,R_total:Y-b,R_opportunity:d*(I-q),R_density:I*(s-d),R_decision:Y-s,R_frontier:s-b}
 near(vals.R_opportunity+vals.R_density,vals.R_frontier);near(vals.R_frontier+vals.R_decision,vals.R_total)
 for(let key in vals)w[key+k]=vals[key]
 }
 assert(w.L5<=w.L4)
 if(w.J5)full.push({...w,success:pools.filter(p=>hit(p)==5).map(pool=>({pool,m0Only:m0Pool.filter(n=>!pool.includes(n)),successOnly:pool.filter(n=>!m0Pool.includes(n))}))})
 hist.push(H);spaces.push(S);idx++
}
save('input_audit',audit)
for(let [n,v] of Object.entries({frontier_audit:front,perwindow:rows,coverage_histogram:hist,opportunity_space:spaces,highhit_windows:rows.filter(w=>w.I4),G41_cases:rows.filter(w=>w.G4=='G41')}))save(n,v,true)
save('fullhit_cases',full)
bits.forEach((b,i)=>fs.writeFileSync('R12_U'+(4+i)+'.bin',b))
console.log(idx,full.length)
require('./stats')(rows,hist)
