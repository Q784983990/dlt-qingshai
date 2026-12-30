const {plan,avg,sum,seq,eq,near,assert,obj}=require('./input')
const N=plan.reps,keys=['uniform.within','uniform.between','uniform.fullWithin','fixed.within','fixed.between','fixed.fullWithin']
function simulate(raw,alt){
 let state=plan.seed
 function rng(){let t=state=(state+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
 let accum=obj(['early','late'],g=>obj(keys,k=>({samples:new Float64Array(N),vars:[],obs:[],centers:[],lo:[],hi:[]}))),moments=[]
 function moment(z,h){
 if(!h||!z.length)return [0,0,0,0]
 let n=z.length,m=avg(z),s=z.slice().sort((a,b)=>a-b),v=n==1||n==h||s[0]==s[n-1]?0:h*(n-h)/(n-1)*avg(z.map(x=>(x-m)**2));if(alt&&n>1)near(v,h*(n-h)/(n-1)*(sum(z.map(x=>x*x))/n-m*m))
 return [m*h,Math.max(0,v),sum(s.slice(0,h)),sum(s.slice(n-h))]
 }
 function put(dest,obs,m,record,k){
 let [c,v,l,h]=m;assert(obs>=l-1e-9&&obs<=h+1e-9);dest.vars.push(v);dest.obs.push(obs);dest.centers.push(c);dest.lo.push(l);dest.hi.push(h);record[k]={mean:c,variance:v,min:l,max:h}
 }
 function sample(A,z,h){
 let n=z.length;if(!h||n<=h||z.every(x=>x===z[0]))return
 let center=avg(z)*h,perm=seq(n)
 for(let b=0;b<N;b++){
 let t=0
 for(let j=0;j<h;j++){let k=j+Math.floor(rng()*(n-j)),u=perm[k];perm[k]=perm[j];perm[j]=u;t+=z[u]}
 A[b]+=t-center
 }
 }
 for(let {row:w,classes,v,bar,star} of raw){
 let rec={issue:w.issue},acc=accum[w.segment],A=v.map(x=>x.C-bar[x.num]),B=v.map(x=>x.F?bar[x.num]-9/w.U:0),C=v.map(x=>x.C-star[x.num])
 for(let [i,z] of [A,B,C].entries()){let k=keys[i],m=moment(z,5);near(m[0],0);put(acc[k],w[k.split('.')[1]],m,rec,k)}
 let a=acc[keys[0]].samples,b=acc[keys[1]].samples,c=acc[keys[2]].samples,perm=seq(35)
 for(let r=0;r<N;r++){
 let x=0,y=0,z=0
 for(let j=0;j<5;j++){
 let k=j+Math.floor(rng()*(35-j)),u=perm[k];perm[k]=perm[j];perm[j]=u;x+=A[u];y+=B[u];z+=C[u]
 }
 a[r]+=x;b[r]+=y;c[r]+=z
 }
 for(let idx of [3,4,5]){
 let k=keys[idx],m=[0,0,0,0],z=[A,B,C][idx-3],total=0
 for(let g of classes){
 let members=idx==5?g.members:g.positive,h=members.filter(n=>v[n-1].actual).length,vals=members.map(n=>z[n-1])
 total+=h
 let u=moment(vals,h);near(idx==4?u[0]:0,u[0]);for(let j=0;j<4;j++)m[j]+=u[j]
 if(idx!=4)sample(acc[k].samples,vals,h)
 }
 if(idx!=5)eq(total,w.H)
 if(idx==4){near(m[0],w.between);near(m[1],0)}
 put(acc[k],w[k.split('.')[1]],m,rec,k)
 }
 moments.push(rec)
 }
 let out={settings:{N,seed:plan.seed,rng:plan.RNG,order:'timeline; uniform common 5; fixed positive then full, ascending class minimum, skip constant or fully sampled groups; in-place partial Fisher-Yates, reset permutation per window/group'},segments:{}}
 for(let g of plan.segments)out.segments[g]=obj(keys,k=>{
 let q=(g=='all'?['early','late']:[g]).map(y=>accum[y][k]),arr=f=>q.flatMap(x=>x[f]),n=arr('obs').length,observed=avg(arr('obs')),center=avg(arr('centers')),variance=sum(arr('vars'))/n**2,min=avg(arr('lo')),max=avg(arr('hi')),d=observed-center
 let draws=Float64Array.from(q[0].samples,(x,i)=>center+(x+(q[1]?.samples[i]||0))/n).sort(),simMean=avg(draws),simVariance=sum(draws.map(x=>(x-simMean)**2))/N
 let degenerate=variance<1e-19,p=degenerate?1:(1+draws.reduce((s,x)=>s+(Math.abs(x-center)>=Math.abs(d)-1e-10),0))/(N+1)
 assert(Math.abs(simMean-center)<=6*Math.sqrt(variance/N)+1e-9&&draws[0]>=min-1e-9&&draws[N-1]<=max+1e-9)
 assert(Math.abs(simVariance-variance)<variance*.04+1e-12)
 return {n,variableWindows:arr('vars').filter(x=>x>1e-15).length,observed,center,variance,simMean,simVariance,min,max,reference95:[draws[5000],draws[195000]],degenerate,twoSided:p,mcSE:Math.sqrt(p*(1-p)/N)}
 })
 return {out,moments}
}
module.exports=simulate

