const {sum,seq,eq,assert,near,plan}=require('./base')
const bit=n=>2**(n-1),mask=p=>sum(p.map(bit)),choose=(n,k)=>k<0||k>n?0:seq(k).reduce((p,i)=>p*(n-i)/(i+1),1)
function combinations(v,r){
 let out=[]
 function visit(start,left,p){if(!left){out.push(p);return}for(let j=start;j<=v.length-left;j++)visit(j+1,left-1,p.concat(v[j]))}
 visit(0,r,[]);return out
}
function classes(src,i,w,legal,cls,pairs,alt){
 const {a}=src,sets=[],link=seq(36).map(()=>new Set()),four=new Map(),co=new Int32Array(1296),cross=new Int32Array(1296)
 for(let t=a.ptr.readInt32LE(i*4);t<a.ptr.readInt32LE(4*i+4);t++){
 let p=Array.from(a.nums.subarray(5*t,5*t+5)),code=mask(p);sets.push(p)
 for(let x of p){let m=code-bit(x);link[x].add(m)
 if(!alt){if(!four.has(m))four.set(m,[]);four.get(m).push(x);for(let y of p)co[x*36+y]++}}
 }
 const codes=new Set(sets.map(mask));eq(sets,legal.legalSets);eq(codes.size,w.candidateCount);eq(sets.length,codes.size)
 if(!alt)for(let group of four.values())for(let x of group)for(let y of group)cross[x*36+y]++
 const active=seq(35).map(i=>i+1).filter(n=>link[n].size),rel=link.map((_,n)=>[n])
 let count=0,index=0
 for(let x of active)for(let y of active)if(x<y){
 let same
 if(alt){
 let valid=(a,b)=>{for(let q of link[a])if(!(Math.floor(q/bit(b))%2)&&!codes.has(q+bit(b)))return false;return true}
 same=valid(x,y)&&valid(y,x)
 }else same=link[x].size==link[y].size&&link[x].size-co[x*36+y]==cross[x*36+y]
 let r=pairs.rows[index++];eq([r[0],r[1],r[7]],[x,y,same]);if(same){count++;rel[x].push(y);rel[y].push(x)}
 }
 eq(index,pairs.rows.length)
 for(let x of active)rel[x].sort((a,b)=>a-b)
 for(let x of active)for(let y of rel[x])eq(rel[x],rel[y])
 let groups=active.filter(n=>rel[n][0]==n).map(n=>rel[n]),inactive=seq(35).map(i=>i+1).filter(n=>!link[n].size)
 eq(groups,cls.classes.map(x=>x.members));eq(inactive,cls.inactive)
 let P=src.pools.get(w.issue).frontier;eq(P,legal.frontier);eq(legal.K,w.Kmax);eq(new Set(P.map(mask)).size,P.length)
 function K(p){
 if(!alt)return combinations(p,5).filter(q=>codes.has(mask(q))).length
 let flags=new Uint8Array(36);for(let n of p)flags[n]=1
 let k=0;for(let q of sets)if(flags[q[0]]&&flags[q[1]]&&flags[q[2]]&&flags[q[3]]&&flags[q[4]])k++;return k
 }
 for(let p of P){eq(new Set(p).size,9);assert(p.every(n=>active.includes(n)));eq(K(p),w.Kmax)}
 return {groups,inactive,P,K,count}
}
function distribution(n,r,h,alt){
 let mass=[1],size=1,mean=0
 for(let [j,N] of n.entries()){
 let R=r[j],H=h[j],scale=choose(N,R);assert(R>=0&&R<=N&&H>=0&&H<=N);size*=scale;mean+=R*H/N
 let p
 if(alt){
 // Coefficient of u^R in product over members (1+u z^hit).
 let dp=seq(R+1).map(()=>Array(H+1).fill(0));dp[0][0]=1
 for(let m=0;m<N;m++)for(let y=Math.min(R,m+1);y>0;y--)for(let x=+(m<H);x<=H;x++)dp[y][x]+=dp[y-1][x- +(m<H)]
 p=dp[R];eq(sum(p),scale)
 }else p=seq(H+1).map(x=>choose(H,x)*choose(N-H,R-x)/scale)
 let z=Array(mass.length+H).fill(0)
 mass.forEach((a,i)=>p.forEach((b,k)=>z[i+k]+=a*b));mass=z
 }
 while(mass.length<6)mass.push(0)
 let counts=alt?mass:mass.map(x=>Math.round(x*size));eq(sum(counts),size);assert(counts.every(x=>Number.isSafeInteger(x)&&x>=0))
 let probabilities=counts.map(x=>x/size);near(sum(probabilities),1);near(sum(probabilities.map((x,i)=>x*i)),mean)
 if(!alt)mass.forEach((x,i)=>near(x,probabilities[i]))
 return {size,counts,probabilities,mean}
}
function auditOrbit(groups,r,y,actual,K,k,rng,checks){
 let possible=groups.map((g,i)=>combinations(g,r[i]))
 function verify(p){eq(K(p),k);return p.filter(n=>actual.includes(n)).length}
 if(y.size<=plan.orbitAudit.enumerateThrough){
 let bins=Array(6).fill(0)
 function walk(i,p){if(i==groups.length){bins[verify(p)]++;return}for(let q of possible[i])walk(i+1,p.concat(q))}
 walk(0,[]);eq(bins,y.counts);checks.completeVectors++;checks.exhaustivePools+=y.size
 }else{
 checks.largeVectors++;for(let i=0;i<plan.orbitAudit.largerChecksPerDistinctVector;i++){let hit=verify(possible.flatMap(q=>q[Math.floor(rng()*q.length)]));assert(y.counts[hit]>0);checks.randomPools++}
 }
}
module.exports={classes,choose,distribution,auditOrbit,combinations,mask}
