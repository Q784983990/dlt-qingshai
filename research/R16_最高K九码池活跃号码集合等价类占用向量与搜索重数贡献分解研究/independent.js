const {sum,avg,near,eq,assert,obj,seq,K,methods,effects,choose}=require('./base')
const C=seq(36).map(n=>seq(36).map(k=>choose(n,k)))
function reversed(n,r,h){
 let z=[1]
 for(let i=0;i<h.length;i++){
 if(!h[i])continue
 let next=Array(z.length+h[i]).fill(0)
 for(let k=0;k<=h[i];k++)for(let j=0;j<z.length;j++)next[j+k]+=z[j]*C[r[i]][k]*C[n[i]-r[i]][h[i]-k]
 z=next
 }
 let denom=sum(z);while(z.length<6)z.push(0)
 return [sum(z.map((x,i)=>x*i))/denom,sum(z.slice(3))/denom,(z[4]+z[5])/denom,z[5]/denom]
}
function moments(w,rows,s){
 let seen=new Map(s.fixedSupport||s.conditionalSupport.map(([h,t])=>[h.join(),t])),n=s.n,base=[9/7,30702/324632,3402/324632,126/324632]
 eq(seen.size,s.fixedCount);eq(sum([...seen.values()]),C[w.a][w.H])
 let m=obj(Object.keys(s.moments),()=>[0,0]),count=0,h=n.map(()=>0)
 function put(key,y,p){m[key][0]+=p*y;m[key][1]+=p*y*y}
 function expand(i,t,b){
 if(i>=0){for(let j=Math.min(t,n[i]);j>=0;j--){h[i]=j;expand(i-1,t-j,b*C[n[i]][j])}return}
 if(t>35-w.a)return
 count++
 let H=5-t,A=reversed([w.a],[9],[H]),p=b*C[35-w.a][t]/324632,f=H==w.H?b/C[w.a][H]:0
 if(f){eq(seen.get(h.join()),b);seen.delete(h.join())}
 let X=rows.map(v=>reversed(n,v.r,h))
 K.forEach((k,j)=>{
 let vm=sum(X.map((x,i)=>rows[i].m*x[j]))/w.M
 put('uniform.'+k+'.entry',A[j]-base[j],p);put('uniform.'+k+'.retained',vm-base[j],p)
 if(f){
 let ve=avg(X.map(x=>x[j])),vo=sum(X.map((x,i)=>x[j]*rows[i].O))/w.totalO
 let effects={restriction:vo-A[j],multiplicity:vm-vo,equalRestriction:ve-A[j],multiplicityEqual:vm-ve,equalOrbit:ve-vo,decision:X[w.chosen][j]-vm}
 for(let e in effects)put('fixedH.'+k+'.'+e,effects[e],f)
 }
 })
 }
 expand(n.length-1,5,1)
 eq(count,s.uniformCount);eq(seen.size,0)
 for(let key in m){near(m[key][0],0);near(m[key][1],s.moments[key].variance)}
}
module.exports=(data,s,B,R,support)=>{
 const vectors=Object.groupBy(data.vectors,x=>x.issue),ids=new Map()
 data.V.forEach((w,j)=>{
 let a=data.activeRows[j],rows=vectors[w.issue],q=reversed([w.a],[9],[w.H])
 eq(a.groups.flat().length,w.a);eq(sum(a.h),w.H);eq(new Set(a.groups.flat()).size,w.a)
 for(let i=0;i<6;i++)near(w.pmf.A9[i],C[9][i]*(C[w.a-9][w.H-i]||0)/C[w.a][w.H])
 for(let x of rows){
 let y=reversed(a.n,x.r,a.h)
 eq(x.m,a.vectorByPool.filter(i=>i==x.id).length)
 eq(x.O,x.r.reduce((p,r,i)=>p*C[a.n[i]][r],1))
 near(x.VE,1/w.L);near(x.VO,x.O/w.totalO);near(x.VM,x.m/w.M);eq(x.VD,+(x.id==a.vectorByPool[w.m0Index]))
 K.forEach((k,i)=>near(y[i],x.scores[k]))
 }
 K.forEach((k,i)=>{
 let x=w.scores
 near(x.A9[k],q[i]);near(x.VE[k],avg(rows.map(y=>y.scores[k])));near(x.VO[k],sum(rows.map(y=>y.O*y.scores[k]))/w.totalO)
 near(x.VM[k],avg(a.vectorByPool.map(v=>rows[v].scores[k])));near(x.VD[k],rows[w.chosen].scores[k])
 })
 moments(w,rows,support[j])
 })
 for(let seg of ['all','early','late'])for(let level of ['all','single','multi']){
 let g=seg+'.'+level,rows=data.V.filter(w=>(seg=='all'||w.segment==seg)&&(level=='all'||(level=='single'?w.L===1:w.L>1))),n=rows.length
 eq(n,s.totals[g].n);eq(n,B[g].denom);eq(n,R[g].denom)
 eq(B[g].effective+B[g].invalid,10000)
 let pairs={entry:'A9 B0',restriction:'VO A9',multiplicity:'VM VO',equalRestriction:'VE A9',multiplicityEqual:'VM VE',equalOrbit:'VE VO',decision:'VD VM',retained:'VM B0',identity:'M0 VD',total:'M0 B0'}
 for(let k of K){
 let t=s.totals[g].metrics[k]
 for(let z of methods){let total=sum(rows.map(w=>w.scores[z][k]));near(total,t.ref[z].sum);near(total/n,t.ref[z].mean)}
 for(let [e,names] of Object.entries(pairs)){
 let [u,v]=names.split(' '),val=t.ref[u].sum-t.ref[v].sum;near(val,t.contrast[e].sum);near(val/n,t.contrast[e].mean);near(val,B[g].metrics[k][e].sum.point)
 if(!['total','identity'].includes(e)){
 let mode=e=='entry'||e=='retained'?'uniform':'fixedH',key=mode+'.'+k+'.'+e
 near(R[g].tests[key].point,val/n)
 if(k!='eq5'){ids.set(g+'.'+k+'.'+key.split('.')[0]+'.'+e,R[g].tests[key].p);ids.set(g+'.'+k+'.block.'+e,B[g].metrics[k][e].mean.p)}
 }
 }
 if(k=='ge4'||k=='eq5'){
 let flow=s.flows[g][k],a=Object.values(flow.groups).flatMap(x=>x.issues)
 eq(a.sort(),rows.map(w=>w.issue).sort())
 for(let [i,z] of ['outside','lostOrbit','lostFront','lostDecision','success'].entries()){
 let test=w=>[w.H>=(k=='ge4'?4:5),w.scores.VE[k]>0,w.scores.B1[k]>0,w.scores.M0[k]>0].filter(Boolean).length
 let subset=rows.filter(w=>test(w)==i)
 eq(subset.map(w=>w.issue),flow.groups[z].issues);eq(flow.funnel[i].n,rows.filter(w=>test(w)>=i).length)
 for(let m of methods)near(sum(subset.map(w=>w.scores[m][k])),flow.groups[z].ref[m].sum)
 }
 }
 }
 }
 eq(ids.size,432)
 for(let [set,n] of [[s.tests.primary,2],[s.tests.family,430]]){
 eq(set.length,n);let prev=0
 for(let [i,t] of set.entries()){
 eq(t.p,ids.get(t.id));assert(ids.delete(t.id));assert(t.p>=prev);prev=t.p
 eq(t.holm,Math.min(1,Math.max(...set.slice(0,i+1).map((x,j)=>x.p*(n-j)))))
 }
 }
 eq(ids.size,0);eq(s.tests.primary.map(t=>t.id).sort(),['all.all.ge4.fixedH.multiplicity','all.all.ge4.fixedH.restriction'])
}

