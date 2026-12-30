const {assert,eq,near,sum,avg,seq,obj,levels,layers}=require('./base')
const pmf=[65780,134550,93600,27300,3276,126].map(x=>x/324632)
const mu=45/35,varX=5*9/35*26/35*30/34,coef=obj([4,5],k=>{
 let b=(k===4?3402:126)/324632
 return {b,beta:((k===4?4*3276:0)/324632+5*126/324632-mu*b)/varX}
})
near(sum(pmf),1)
function rebuild(src){
 const {W,pools,a}=src,pre=new Map(),nums=[],pairRows=[],cases=[],v=W.filter(w=>!w.empty)
 let multi=0
 W.forEach((w,i)=>{
 if(w.empty)return
 const {issue,actual,m0Pool}=w,P=pools.get(issue).frontier,M=P.length
 const roles=seq(35).map(()=>({}))
 for(let j=a.ptr.readInt32LE(i*4)*5;j<a.ptr.readInt32LE(4*i+4)*5;j++){
 let r=roles[a.nums[j]-1],k=a.role[j];r[k]=(r[k]||0)+1
 }
 let freq=seq(35).map(j=>P.filter(p=>p.includes(j+1)).length)
 let rows=freq.map((F,j)=>{
 let num=j+1,C=F/M,band=a.band[i*35+j],pos=a.pos[i*35+j],rr=Object.keys(roles[j]).map(Number),rc=Object.values(roles[j])
 if(rr.length>1)multi++
 return {num,F,C,layer:!F?0:F==M?6:[.2,.4,.6,.8,1].findIndex(x=>C<=x)+1,rank:freq.filter(t=>t>F).length+1,ties:freq.filter(t=>t==F).length,m0:m0Pool.includes(num),band,pos,distance:Math.abs(4-pos),roles:rr,roleCounts:rc,participation:sum(rc),actual:actual.includes(num)}
 })
 eq(rows,src.pre.get(issue));pre.set(issue,rows);nums.push(...rows.map(t=>({issue,M,...t})))
 let active=rows.filter(t=>t.F),hit=rows.filter(t=>t.actual),U=active.length,H=hit.filter(t=>t.F).length,score=p=>p.filter(x=>actual.includes(x)).length,S=avg(P.map(score)),D=(7*sum(hit.map(t=>t.F))-9*M)/(7*M),A=9*(H/U-1/7),B=S-9*H/U
 near(S,avg(P.map(score)));near(A+B,D)
 let variance=(arr,h)=>h*(arr.length-h)/(arr.length-1)*avg(arr.map(t=>(t.C-9/arr.length)**2))
 Object.assign(w,{M,U,H,S,D,A,B,varS:variance(rows,5),varB:variance(active,H),pairs:{},layers:{}})
 for(let [j,k] of layers.entries()){
 let n=rows.filter(t=>t.layer==j).length,hits=hit.filter(t=>t.layer==j).length
 w.layers[k]={n,hits,rate:n?hits/n:null,expected:n/7,excess:hits-n/7};w[k]=n?hits/n-1/7:null
 }
 for(let k of [4,5]){
 let J=P.filter(p=>score(p)>=k).length
 eq(J,w['J'+k]);eq(J/M,w['s'+k]);eq(w['G'+k],'G'+k+(!J?0:score(m0Pool)<k?1:J==M?3:2))
 near(w['R_frontier'+k],J/M-coef[k].b);near(w['R_density'+k],J?J/M-w['d'+k]:0)
 w['linear'+k]=coef[k].beta*D;w['rest'+k]=J/M-coef[k].b-w['linear'+k]
 w['condLin'+k]=w['condRest'+k]=0
 }
 for(let [idx,k] of levels.entries()){
 let groups=new Map(),t={tie:0,highOnly:0,lowOnly:0,both:0,neither:0},values=[]
 for(let x of active){
 let key=JSON.stringify(idx==0?[]:[x.band,x.roles,x.participation,x.distance].slice(0,idx+1))
 if(!groups.has(key))groups.set(key,[])
 }
 for(let x of active)for(let y of active){
 if(x.num>=y.num)continue
 if(idx>=1&&(x.band!=y.band||String(x.roles)!=String(y.roles)))continue
 if(idx>=2&&x.participation!=y.participation)continue
 if(idx>=3&&x.distance!=y.distance)continue
 let [hi,lo]=x.F<y.F?[y,x]:[x,y],key=JSON.stringify(idx==0?[]:[x.band,x.roles,x.participation,x.distance].slice(0,idx+1))
 let tag=x.F==y.F?'tie':['neither','lowOnly','highOnly','both'][2*hi.actual+Number(lo.actual)]
 t[tag]++;groups.get(key).push([key,hi.num,lo.num,tag,+hi.actual,+lo.actual])
 }
 for(let z of groups.values()){let d=z.filter(r=>r[3]!='tie');if(d.length)values.push(sum(d.map(r=>r[4]-r[5]))/d.length)}
 w['pair'+k]=avg(values);w.pairs[k]={...t,groups:values.length,comparable:t.highOnly+t.lowOnly+t.both+t.neither}
 pairRows.push({issue,level:k,columns:['group','higherOrFirst','lowerOrSecond','hitClass','hit1','hit2'],rows:[...groups.values()].flat()})
 }
 if(!w.I4)return
 let average=p=>avg(p.map(n=>freq[n-1]/M)),success=P.filter(p=>score(p)>=4).map(pool=>({pool,hits:score(pool),average:average(pool),shared:pool.filter(n=>m0Pool.includes(n)),onlySuccess:pool.filter(n=>!m0Pool.includes(n)),onlyM0:m0Pool.filter(n=>!pool.includes(n))})),missed=hit.filter(t=>!t.m0),kept=rows.filter(t=>t.m0&&!t.actual),vals=hit.map(t=>t.C)
 let summary={actualMean:avg(vals),min:Math.min(...vals),max:Math.max(...vals),core:vals.filter(x=>x==1).length,zero:vals.filter(x=>x==0).length,m0Mean:average(m0Pool),successMean:avg(success.map(t=>t.average)),failedMean:avg(P.filter(p=>score(p)<4).map(average)),missedMean:avg(missed.map(t=>t.C)),keptMean:avg(kept.map(t=>t.C))}
 if(w.G4=='G41')w.missGap=summary.missedMean-summary.keptMean
 cases.push({w,summary,actualDetails:hit,missed,kept,success,coreTotal:freq.filter(x=>x==M).length})
 })
 eq([W.length,v.length,sum(v.map(w=>w.M)),nums.length,multi,cases.length],[1490,1486,33181,52010,641,101])
 eq(levels.map(k=>sum(v.map(w=>w.pairs[k].comparable))),[190163,45030,37055,4199])
 return {pre,W,v,pools,nums,pairRows,cases,projection:{mu,pmf,varX,coef}}
}
module.exports=rebuild
