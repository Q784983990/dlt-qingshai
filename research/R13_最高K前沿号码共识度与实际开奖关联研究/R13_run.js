const {load,save,fs,eq}=require('./source'),{sum,mean,dict,stat,near,mu,coef,pairs,layers}=require('./math')
const {audit,update,review,W,pre,pools}=load()
save('input_audit',audit);save('dynamic_update',update);save('26149_forward_review',review)
const V=W.filter(w=>!w.empty),numbers=[],pairRows=[],cases=[]
function compare(v,w){
 let active=v.filter(x=>x.F)
 w.pairs={}
 for(let [level,key] of pairs.entries()){
 let groups=Object.groupBy(active,x=>JSON.stringify([x.band,x.roles,x.participation,x.distance].slice(0,[0,2,3,4][level])))
 let rows=[],agg={tie:0,highOnly:0,lowOnly:0,both:0,neither:0},diff=[]
 for(let [group,items] of Object.entries(groups)){
 let d=[]
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
 let a=items[i],b=items[j];if(a.F<b.F)[a,b]=[b,a]
 let status=a.F==b.F?'tie':a.actual?b.actual?'both':'highOnly':b.actual?'lowOnly':'neither'
 agg[status]++;rows.push([group,a.num,b.num,status,+a.actual,+b.actual])
 if(status!='tie')d.push(+a.actual- +b.actual)
 }
 if(d.length)diff.push(mean(d))
 }
 w['pair'+key]=mean(diff);w.pairs[key]={...agg,groups:diff.length,comparable:rows.length-agg.tie}
 pairRows.push({issue:w.issue,level:key,columns:['group','higherOrFirst','lowerOrSecond','hitClass','hit1','hit2'],rows})
 }
}
for(let w of V){
 let {issue,actual,m0Pool}=w,v=pre.get(issue),P=pools.get(issue).frontier,M=w.M=P.length,a=v.filter(x=>x.actual),u=v.filter(x=>x.F),U=w.U=u.length,H=w.H=a.filter(x=>x.F).length
 let S=w.S=sum(a.map(x=>x.F))/M
 w.D=(7*sum(a.map(x=>x.F))-9*M)/(7*M);w.A=9*(H/U-1/7);w.B=S-9*H/U;near(w.D,w.A+w.B)
 w.varS=5*30/34*mean(v.map(x=>(x.C-9/35)**2));w.varB=H*(U-H)/(U-1)*mean(u.map(x=>(x.C-9/U)**2))
 w.layers=dict(layers,k=>{let z=v.filter(x=>x.layer==+k[1]),n=z.length,hits=z.filter(x=>x.actual).length;w[k]=n?hits/n-1/7:null;return {n,hits,expected:n/7,excess:hits-n/7,rate:n?hits/n:null}})
 for(let x of v)numbers.push({issue,M,...x})
 for(let k of [4,5]){
 w['linear'+k]=coef[k].beta*w.D;w['rest'+k]=w['s'+k]-coef[k].b-w['linear'+k];near(w['linear'+k]+w['rest'+k],w['R_frontier'+k])
 w['condLin'+k]=w['condRest'+k]=0
 }
 compare(v,w)
 if(!w.I4)continue
 let avg=p=>mean(p.map(n=>v[n-1].C)),hit=p=>p.filter(n=>actual.includes(n)).length,info=p=>({pool:p,hits:hit(p),average:avg(p),shared:p.filter(n=>m0Pool.includes(n)),onlySuccess:p.filter(n=>!m0Pool.includes(n)),onlyM0:m0Pool.filter(n=>!p.includes(n))})
 let success=P.filter(p=>hit(p)>=4).map(info),failed=P.filter(p=>hit(p)<4),missed=a.filter(x=>!x.m0),kept=v.filter(x=>x.m0&&!x.actual)
 eq(success.length,w.J4);eq(success.filter(x=>x.hits==5).length,w.J5)
 let summary={actualMean:S/5,min:Math.min(...a.map(x=>x.C)),max:Math.max(...a.map(x=>x.C)),core:a.filter(x=>x.C==1).length,zero:a.filter(x=>!x.F).length,m0Mean:avg(m0Pool),successMean:mean(success.map(x=>x.average)),failedMean:mean(failed.map(avg)),missedMean:mean(missed.map(x=>x.C)),keptMean:mean(kept.map(x=>x.C))}
 if(w.G4=='G41')w.missGap=summary.missedMean-summary.keptMean
 cases.push({w,summary,actualDetails:a,missed,kept,success,coreTotal:v.filter(x=>x.layer==6).length})
}
save('consensus_details',numbers,true);save('pair_details',pairRows,true)
console.log('prechecks',numbers.length,pairRows.length)
let ref=require('./condition').simulate(V,pre,pools)
save('conditional_reference',ref);save('perwindow',W,true)
let high=cases.map(({w,...x})=>({...w,...x}));save('highhit_windows',high,true);save('G41_cases',high.filter(x=>x.G4=='G41'),true);save('fullhit_cases',high.filter(x=>x.J5).map(x=>({...x,fullSuccess:x.success.filter(y=>y.hits==5)})))
console.log('conditional complete')
require('./summarize')()

