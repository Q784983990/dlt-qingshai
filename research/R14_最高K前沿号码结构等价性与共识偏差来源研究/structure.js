const {sum,avg,seq,eq,assert,near,obj,plan}=require('./input')
const bit=n=>2**(n-1),mask=p=>sum(p.map(bit)),same=(x,y)=>String(x)==String(y)
function evaluate(a,i,w,v,P,alt){
 let {issue,Kmax}=w,M=P.length,active=v.filter(x=>x.participation),ids=active.map(x=>x.num),E=ids.length<=13
 eq(w.searchType,E?'exact':'heuristic');eq(w.activeCount,ids.length)
 let start=a.ptr.readInt32LE(i*4),end=a.ptr.readInt32LE(4*i+4),legal=[],codes=new Set(),links=seq(36).map(()=>new Set()),byFour=new Map(),joint=new Int32Array(1296),common=new Int32Array(1296)
 for(let j=start;j<end;j++){
 let p=Array.from(a.nums.subarray(j*5,j*5+5));assert(p.every((n,k)=>ids.includes(n)&&(!k||n>p[k-1])))
 let m=mask(p);codes.add(m);legal.push(p)
 for(let n of p){
 let q=m-bit(n);links[n].add(q)
 if(!alt){if(!byFour.has(q))byFour.set(q,[]);byFour.get(q).push(n);for(let y of p)joint[n*36+y]++}
 }
 }
 eq(codes.size,w.candidateCount);eq(legal.length,codes.size)
 if(!alt)for(let ns of byFour.values())for(let n of ns)for(let y of ns)common[n*36+y]++
 let seeds=[],seedCounts=seq(36).map(()=>0)
 if(!E){
 let scores=legal.map(p=>sum(p.map(n=>10**(3-v[n-1].distance)))),chosen=new Set()
 if(alt){let first={},best={};legal.forEach((p,j)=>p.forEach(n=>{first[n]??=j;if(best[n]==null||scores[j]>scores[best[n]])best[n]=j}));chosen=new Set([...Object.values(first),...Object.values(best)])}
 else for(let n of ids){let wh=seq(legal.length).filter(j=>legal[j].includes(n));chosen.add(wh[0]);chosen.add(wh.reduce((j,k)=>scores[k]>scores[j]?k:j))}
 seeds=[...chosen].sort((x,y)=>x-y).map(j=>legal[j]);for(let p of seeds)for(let n of p)seedCounts[n]++
 }
 const original=new Set(P.map(mask)),cache=new Map(),lo=Int32Array.from(codes),hi=Uint8Array.from(codes,m=>Math.floor(m/2**32))
 function K(p){
 let m=mask(p);if(cache.has(m))return cache.get(m)
 let k=0
 if(alt){let l=m|0,h=Math.floor(m/2**32);for(let j=0;j<lo.length;j++)if((lo[j]&l)==lo[j]&&(hi[j]&h)==hi[j])k++}
 else{let b=p.map(bit);for(let i=0;i<5;i++)for(let j=i+1;j<6;j++)for(let r=j+1;r<7;r++)for(let t=r+1;t<8;t++)for(let s=t+1;s<9;s++)k+=codes.has(b[i]+b[j]+b[r]+b[t]+b[s])}
 cache.set(m,k);return k
 }
 eq(original.size,M);for(let p of P){eq(new Set(p).size,9);assert(p.every(n=>ids.includes(n)));eq(K(p),Kmax)}
 let rel=new Map(ids.map(x=>[x,new Set([x])])),pairs=[],swaps=[],missing=new Set()
 for(let x of active)for(let y of active){
 let a=x.num,b=y.num;if(a>=b)continue
 let qa,qb,c
 if(!alt){qa=links[a].size-joint[a*36+b];qb=links[b].size-joint[a*36+b];c=common[a*36+b]}
 else{
 let has=(m,n)=>Math.floor(m/bit(n))%2===1
 let A=[...links[a]].filter(m=>!has(m,b)),B=[...links[b]].filter(m=>!has(m,a))
 qa=A.length;qb=B.length;c=A.filter(m=>links[b].has(m)).length
 eq(c,B.filter(m=>links[a].has(m)).length)
 if(qa==qb&&qa==c)assert(A.every(m=>codes.has(m+bit(b)))&&B.every(m=>codes.has(m+bit(a))))
 }
 let equivalent=qa==c&&qb==c
 let row=[a,b,qa,qb,c,qa-c,qb-c,equivalent,x.band==y.band,same(x.roles,y.roles),same(x.roles,y.roles)&&same(x.roleCounts,y.roleCounts),x.participation==y.participation,x.pos==y.pos,x.distance==y.distance]
 pairs.push(row)
 if(!equivalent)continue
 rel.get(a).add(b);rel.get(b).add(a)
 let absent=0,changed=0
 for(let p of P){
 if(p.includes(a)==p.includes(b))continue
 changed++
 let swapped=p.map(n=>n==a?b:n==b?a:n);eq(K(swapped),Kmax)
 let code=mask(swapped);if(!original.has(code)){absent++;missing.add(code)}
 }
 if(!absent)eq(x.F,y.F)
 if(E)assert(!absent&&x.F==y.F,'Exact frontier inconsistent '+issue)
 swaps.push([a,b,M,M-absent,absent,changed,Kmax,true,!absent])
 }
 let classes=[],bar=seq(36).map(()=>0),star=bar.slice(),cores=[]
 for(let n of ids){
 let g=[...rel.get(n)].sort((a,b)=>a-b)
 assert(g.includes(n));for(let j of g){assert(rel.get(j).has(n));eq([...rel.get(j)].sort((a,b)=>a-b),g)}
 if(g[0]!=n)continue
 let pos=g.filter(j=>v[j-1].F>0),freq=g.map(j=>v[j-1].F),min=Math.min(...freq),max=Math.max(...freq),delta=(max-min)/M,mean=sum(freq)/M/g.length,positiveMean=pos.length?sum(freq)/M/pos.length:0
 let unequal=0;for(let j of g){star[j]=mean;if(pos.includes(j))bar[j]=positiveMean
 for(let k of g)if(k>j&&v[j-1].F!=v[k-1].F)unequal++
 if(v[j-1].F==M)cores.push({num:j,type:g.length==1?'K1':min==M?'K2':'K3',actual:v[j-1].actual,classID:n})}
 classes.push({id:n,members:g,positive:pos,counts:freq,min:min/M,max:max/M,mean,positiveMean,delta,bin:plan.deltaUpper.findIndex(x=>delta<=x),variance:avg(freq.map(f=>(f/M-mean)**2)),unequal,equal:!unequal,mixedZero:min==0&&max>0,hasCore:max==M,mixedCore:max==M&&min<M})
 }
 eq(sum(classes.map(t=>t.members.length)),ids.length)
 let multi=classes.filter(t=>t.members.length>1),nonclosed=swaps.filter(t=>!t[8]).length
 let info={issue,search:E?'E':'H',active:ids.length,inactive:v.filter(t=>!t.participation).map(x=>x.num),classes:classes.length,singles:classes.length-multi.length,multi:multi.length,maxSize:Math.max(...classes.map(t=>t.members.length)),multiNumbers:sum(multi.map(t=>t.members.length)),equivalent:swaps.length,crossBand:pairs.filter(t=>t[7]&&!t[8]).length,crossRole:pairs.filter(t=>t[7]&&!t[9]).length,nonclosed,closed:!nonclosed,missingImages:sum(swaps.map(t=>t[4])),uniqueMissing:missing.size,asymmetric:multi.filter(t=>!t.equal).length,zeroMixed:multi.filter(t=>t.mixedZero).length,coreMixed:multi.filter(t=>t.mixedCore).length}
 return {info,legal,classes,swaps,pairs,cores,bar,star,rel,seeds,seedCounts}
}
module.exports=evaluate
