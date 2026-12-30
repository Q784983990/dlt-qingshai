const {plan,seq,obj,K,eq,assert,sum,avg,near,rng}=require('./base')
const C=seq(36).map(()=>Array(36).fill(0))
for(let i=0;i<=35;i++){C[i][0]=1;for(let j=1;j<=i;j++)C[i][j]=C[i-1][j-1]+C[i-1][j]}
function law(n,r,h,alt){
 let f=[1,0,0,0,0,0],hi=0
 for(let j=0;j<n.length;j++){
 let N=n[j],R=r[j],H=h[j];if(!H||!R)continue
 let b=Array(6).fill(0),m=Math.min(R,H)
 for(let x=Math.max(0,R+H-N);x<=m;x++){
 let p=C[H][x]*C[N-H][R-x]/C[N][R]
 if(alt)near(p,C[R][x]*C[N-R][H-x]/C[N][H])
 for(let t=0;t<=hi;t++)b[t+x]+=p*f[t]
 }
 hi+=m;f=b
 }
 return [f[1]+2*f[2]+3*f[3]+4*f[4]+5*f[5],f[3]+f[4]+f[5],f[4]+f[5],f[5]]
}
const defs=['uniform','fixedH'].flatMap(kind=>K.flatMap(k=>plan[kind].map(e=>({kind,k,e,key:kind+'.'+k+'.'+e}))))
function table(w,v,n,alt){
 let list=[],h=n.map(()=>0),a=w.a,H=w.H,base=K.map(k=>w.scores.B0[k]),A=seq(6).map(j=>law([a],[9],[j],alt))
 function visit(j,left,wt){
 if(j<n.length){
 for(let i=0;i<=Math.min(n[j],left);i++){h[j]=i;visit(j+1,left-i,wt*C[n[j]][i])}return
 }
 if(left>35-a)return
 let T=5-left,uni=wt*C[35-a][left],fix=T===H?wt:0
 let pm=v.map(x=>law(n,x.r,h,alt)),u=[],f=[]
 for(let k=0;k<4;k++){
 let z=pm.map(x=>x[k]),m=0,o=0,e=0
 for(let i=0;i<v.length;i++){m+=v[i].VM*z[i];o+=v[i].VO*z[i];e+=v[i].VE*z[i]}
 let t=A[T][k]
 u.push(t-base[k],m-base[k])
 f.push(o-t,m-o,e-t,m-e,e-o,z[w.chosen]-m)
 }
 if(alt){
 let p=1,b=a,d=T
 for(let i=0;i<n.length;i++){p*=C[n[i]][h[i]]*C[b-n[i]][d-h[i]]/C[b][d];b-=n[i];d-=h[i]}
 near(p,wt/C[a][T]);near(uni/324632,p*C[a][T]*C[35-a][left]/324632)
 if(fix)near(fix/C[a][H],p)
 }
 list.push({h:h.slice(),T,uni,fix,u,f})
 }
 visit(0,5,1)
 let fixed=list.filter(x=>x.fix)
 let output={issue:w.issue,H,n,fixedDenom:C[a][H],fixedCount:fixed.length,uniformCount:list.length,uniformDenom:324632,conditionalSupport:fixed.map(x=>[x.h,x.fix]),moments:{}},tables={}
 for(let [type,items,field,weight,den] of [['uniform',list,'u','uni',324632],['fixedH',fixed,'f','fix',C[a][H]]]){
 let lookup=new Uint16Array(den),start=0;assert(items.length<65536)
 items.forEach((x,i)=>{lookup.fill(i,start,start+x[weight]);start+=x[weight]});eq(start,den)
 tables[type]={lookup,den,columns:{}}
 let ids=defs.filter(x=>x.kind==type)
 ids.forEach(({key,k,e},j)=>{
 let values=Float64Array.from(items,x=>x[field][j]),s=0,t=0,min=Infinity,max=-Infinity
 for(let i=0;i<items.length;i++){let x=values[i],wt=items[i][weight];s+=wt*x;t+=wt*x*x;min=Math.min(min,x);max=Math.max(max,x)}
 near(s/den,0);assert(w.delta[k][e]>=min-1e-10&&w.delta[k][e]<=max+1e-10)
 output.moments[key]={mean:s/den,variance:t/den,min,max}
 if(t/den>1e-26)tables[type].columns[key]=values
 })
 }
 return {output,tables}
}
function simulate(data,alt){
 const N=plan.B,rand=rng(plan.seed),moments=[],vectors=Object.groupBy(data.vectors,x=>x.issue),keys=defs.map(x=>x.key)
 let cells=['early.single','early.multi','late.single','late.multi'],arr=obj(cells,()=>obj(keys,()=>new Float64Array(N))),ix=new Uint16Array(N),u=new Float64Array(N)
 for(let [j,w] of data.V.entries()){
 let {output,tables}=table(w,vectors[w.issue],data.activeRows[j].n,alt),cell=w.segment+'.'+w.level
 moments.push(output)
 for(let i=0;i<N;i++)u[i]=rand()
 for(let {lookup,den,columns} of Object.values(tables)){
 for(let i=0;i<N;i++)ix[i]=lookup[Math.floor(u[i]*den)]
 for(let key in columns){
 let z=columns[key],y=arr[cell][key]
 for(let i=0;i<N;i++)y[i]+=z[ix[i]]
 }
 }
 }
 let results={}
 for(let seg of plan.segments)for(let level of plan.strata){
 let id=seg+'.'+level,active=cells.filter(x=>(seg=='all'||x.startsWith(seg))&&(level=='all'||x.endsWith(level)))
 let rows=data.V.flatMap((w,i)=>active.includes(w.segment+'.'+w.level)?[i]:[]),n=rows.length
 let out=results[id]={denom:n,effective:N,invalid:0,tests:{}}
 for(let {kind,k,e,key} of defs){
 let point=avg(rows.map(i=>data.V[i].delta[k][e])),v=rows.map(i=>moments[i].moments[key]),variance=sum(v.map(t=>t.variance))/n**2,analyticMean=avg(v.map(t=>t.mean)),draws=new Float64Array(N)
 for(let c of active){let src=arr[c][key];for(let i=0;i<N;i++)draws[i]+=src[i]}
 let mean=0,sq=0,tail=0
 for(let i=0;i<N;i++){let z=draws[i]/=n;mean+=z;sq+=z*z;tail+=Math.abs(z)>=Math.abs(point)-1e-10}
 mean/=N;let simVariance=sq/N-mean**2,degenerate=variance<1e-22,p=degenerate?1:(1+tail)/(N+1)
 assert(Math.abs(mean-analyticMean)<6*Math.sqrt(variance/N)+1e-10)
 assert(Math.abs(simVariance-variance)<.06*variance+1e-12)
 draws.sort()
 out.tests[key]={point,analyticMean,variance,simMean:mean,simVariance,ci95:[draws[5000],draws[195000]],p,mcSE:Math.sqrt(p*(1-p)/N),meanSE:Math.sqrt(variance/N),variableN:v.filter(t=>t.variance>1e-20).length,degenerate,rare:k=='eq5'}
 }
 }
 return {moments,results}
}
module.exports=simulate

