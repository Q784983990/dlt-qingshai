const {load,fs,save,sha,eq,assert}=require('./source'),{sum,mean,near,seq,dict,layers,pairs,segs,choose}=require('./math')
const get=n=>JSON.parse(fs.readFileSync('R13_'+n+'.json')),lines=n=>fs.readFileSync('R13_'+n+'.jsonl','utf8').trim().split('\n').map(JSON.parse)
let src=load(),{a,W:original,pools,pre}=src,W=lines('perwindow'),V=W.filter(w=>!w.empty),nums=lines('consensus_details'),pairsIn=lines('pair_details'),blocks=get('block_bootstrap'),ref=get('conditional_reference'),strata=get('consensus_strata'),pair=get('pair_summary'),seg=get('segment_summary'),entry=get('entry_internal_decomposition'),linear=get('linear_projection'),dens=get('density_relation')
let saved=get('input_audit')
for(let [file,x] of Object.entries(saved)){
 if(process.env.R13_ROOT||process.env.R13_DYNAMIC)x.path=src.audit[file].path
}
eq(saved,src.audit);eq(get('dynamic_update'),src.update);eq(get('26149_forward_review'),src.review)
for(let x of Object.values(src.audit))eq(sha(fs.readFileSync(x.path)),x.sha256)
function timeline(w){
 eq(w.length,1490);eq(w.filter(x=>x.empty).map(x=>x.issue),['21046','22043','25002','26147'])
 w.forEach((x,i)=>{eq(x.issue,original[i].issue);assert(x.issue<='26147'&&(!i||x.issue>w[i-1].issue));eq(x.segment,i<741?'early':'late');for(let k in original[i])eq(x[k],original[i][k])})
}
function membership(P,id){
 eq(P.length,pools.get(id).frontierDedup);eq(new Set(P.map(String)).size,P.length)
 for(let p of P){eq(new Set(p).size,9);eq(p.length,9);assert(p.every(x=>Number.isInteger(x)&&x>=1&&x<=35))}
 eq(P,pools.get(id).frontier)
}
function numbers(v,w,i){
 let P=pools.get(w.issue).frontier,M=P.length
 eq(v.length,35);eq(M,w.M);let counts=seq(35).map(()=>({}))
 for(let j=5*a.ptr.readInt32LE(4*i);j<5*a.ptr.readInt32LE(4*i+4);j++){let z=counts[a.nums[j]-1],r=a.role[j];z[r]=(z[r]||0)+1}
 for(let [j,x] of v.entries()){
 let n=j+1,f=P.filter(p=>p.includes(n)).length,r=counts[j],c=f/M
 eq([x.issue,x.M,x.num,x.F,x.C,x.actual,x.m0],[w.issue,M,n,f,c,w.actual.includes(n),w.m0Pool.includes(n)])
 eq(x.layer,!f?0:f==M?6:c<=.2?1:c<=.4?2:c<=.6?3:c<=.8?4:5)
 eq(x.roles,Object.keys(r).map(Number));eq(x.roleCounts,Object.values(r));eq(x.participation,sum(Object.values(r)))
 eq([x.band,x.pos,x.distance],[a.band[35*i+j],a.pos[35*i+j],Math.abs(a.pos[35*i+j]-4)])
 eq(x.rank,1+v.filter(y=>y.C>c).length);eq(x.ties,v.filter(y=>y.F==f).length)
 }
 eq(sum(v.map(x=>x.F)),9*M);near(sum(v.map(x=>x.C)),9)
 let hits=P.map(p=>p.filter(n=>w.actual.includes(n)).length),S=mean(hits),U=v.filter(x=>x.C>0),H=U.filter(x=>x.actual).length
 eq(S,w.S);near(sum(v.filter(x=>x.actual).map(x=>x.C)),S);eq([U.length,H],[w.U,w.H])
 near(w.A,9*H/U.length-9/7);near(w.B,sum(U.filter(x=>x.actual).map(x=>x.C-9/U.length)));near(w.D,S-9/7);near(w.D,w.A+w.B)
 near(w.varS,150/34*(mean(v.map(x=>x.C*x.C))-(9/35)**2));near(w.varB,H*(w.U-H)/(w.U-1)*(mean(U.map(x=>x.C*x.C))-(9/w.U)**2))
 for(let k of [4,5]){
 let s=hits.filter(x=>x>=k).length/M,b=(k==4?3402:126)/324632,beta=((k==4?4*3276:0)+5*126-9/7*b*324632)/324632/(5*9/35*26/35*30/34)
 eq(s,w['s'+k]);near(w['linear'+k],beta*w.D);near(w['rest'+k]+beta*w.D,s-b);near(w['condLin'+k]+w['condRest'+k],w['R_density'+k])
 }
 for(let [j,k] of layers.entries()){
 let z=v.filter(x=>x.layer==j),n=z.length,h=z.filter(x=>x.actual).length
 eq(w.layers[k],{n,hits:h,expected:n/7,excess:h-n/7,rate:n?h/n:null});eq(w[k],n?h/n-1/7:null)
 }
}
function paired(z,w,v,k){
 eq([z.issue,z.level],[w.issue,k]);let level=+k[1],items=[],by={},counts={tie:0,highOnly:0,lowOnly:0,both:0,neither:0}
 for(let x of v)for(let y of v){
 if(!x.F||!y.F||x.num>=y.num)continue
 if(level>=2&&(x.band!=y.band||String(x.roles)!=String(y.roles)))continue
 if(level>=3&&x.participation!=y.participation)continue
 if(level>=4&&x.distance!=y.distance)continue
 let [p,q]=x.C>=y.C?[x,y]:[y,x],g=JSON.stringify(level==1?[]:level==2?[x.band,x.roles]:level==3?[x.band,x.roles,x.participation]:[x.band,x.roles,x.participation,x.distance]),t=x.F==y.F?'tie':['neither','lowOnly','highOnly','both'][2*p.actual+Number(q.actual)]
 items.push([g,p.num,q.num,t,+p.actual,+q.actual]);counts[t]++
 if(t!='tie'){let a=by[g]??=[0,0];a[0]+=Number(p.actual)-Number(q.actual);a[1]++}
 }
 eq(z.rows.map((x=>JSON.stringify(x))).sort(),items.map(x=>JSON.stringify(x)).sort())
 let groups=Object.values(by);eq(w.pairs[k],{...counts,groups:groups.length,comparable:items.length-counts.tie})
 if(groups.length)near(w['pair'+k],mean(groups.map(([d,n])=>d/n)));else eq(w['pair'+k],null)
}
timeline(W);eq([V.length,nums.length,pairsIn.length],[1486,52010,5944])
let j=0
for(let [i,w] of W.entries())if(!w.empty){
 let v=nums.slice(j*35,j*35+35),P=pools.get(w.issue).frontier
 membership(P,w.issue);numbers(v,w,i);pairs.forEach((k,l)=>paired(pairsIn[4*j+l],w,v,k))
 if(w.I4)require('./independent')(w,v,P)
 j++
}
console.log('details OK')

function match(a,b){
 if(typeof a=='number'){assert(typeof b=='number');near(a,b)}
 else if(a&&typeof a=='object'){eq(Object.keys(a).sort(),Object.keys(b).sort());for(let k in a)match(a[k],b[k])}
 else eq(a,b)
}
function group(g,st){
 let v=choose(V,g),raw=choose(W,g),b=blocks[g];eq([raw.length,v.length],{all:[1490,1486],early:[741,740],late:[749,746]}[g])
 eq(seg[g].validN,v.length);eq(seg[g].originalN,raw.length);eq(seg[g].poolCount,sum(v.map(x=>x.M)));eq(seg[g].D,b.D);eq(entry[g].A,b.A);eq(entry[g].B,b.B)
 near(entry[g].covariance,(sum(v.map(x=>x.A*x.B))-b.A.sum.point*b.B.sum.point/v.length)/(v.length-1))
 eq(seg[g].positive,v.filter(w=>w.D>0).length);eq(seg[g].negative,v.filter(w=>w.D<0).length);eq(seg[g].zero,v.filter(w=>w.D==0).length)
 near(seg[g].sd,Math.sqrt(sum(v.map(w=>(w.D-b.D.mean.point)**2))/(v.length-1)))
 for(let k of layers){
 let z=v.map(w=>w.layers[k]),t=st[k],n=sum(z.map(x=>x.n)),h=sum(z.map(x=>x.hits))
 eq([t.count,t.hits,t.windows],[n,h,z.filter(x=>x.n).length]);near(t.expected,n/7);near(t.exposureRate,h/n);near(t.windowRate,mean(z.filter(x=>x.n).map(x=>x.hits/x.n)));eq(t.windowExcess,b[k])
 }
 for(let k of pairs){
 let z=v.map(w=>w.pairs[k]),x=pair[g][k]
 for(let f of Object.keys(z[0]))eq(x[f],sum(z.map(t=>t[f])))
 eq(x.equalWeight,b['pair'+k]);eq(x.incomparable,z.filter(y=>!y.comparable).length);near(x.rawDiff,(x.highOnly-x.lowOnly)/x.comparable)
 }
 for(let k of [4,5]){
 let t=linear[g][k],d=dens[g][k]
 eq(t.linear,b['linear'+k]);eq(t.remaining,b['rest'+k]);eq(t.total,b['R_frontier'+k]);eq(d.conditionalLinear,b['condLin'+k]);eq(d.conditionalRest,b['condRest'+k]);eq(d.density,b['R_density'+k]);eq(d.opportunity,b['R_opportunity'+k])
 near(t.total.sum.point,d.opportunity.sum.point+d.density.sum.point)
 }
}
for(let g of segs)group(g,strata[g])
eq(seg.all.poolCount,33181)
let high=lines('highhit_windows'),miss=lines('G41_cases'),full=get('fullhit_cases')
eq(high.map(x=>x.issue),V.filter(x=>x.I4).map(x=>x.issue));eq(miss,high.filter(x=>x.G4=='G41'));eq([high.length,miss.length,high.filter(x=>x.G4=='G42').length,high.filter(x=>x.G4=='G43').length],[101,76,23,2])
eq(full.map(x=>x.issue),['17039','19121','22022','22062','23003','26128','26129']);eq(sum(full.map(w=>w.fullSuccess.length)),9)
for(let x of high){
 let w=V.find(t=>t.issue==x.issue),v=pre.get(w.issue),P=pools.get(w.issue).frontier,hit=p=>p.filter(n=>w.actual.includes(n)).length
 for(let k in w)eq(x[k],w[k])
 eq(x.actualDetails,v.filter(t=>t.actual));eq(x.missed,v.filter(t=>t.actual&&!t.m0));eq(x.kept,v.filter(t=>!t.actual&&t.m0))
 eq(x.success.map(t=>t.pool),P.filter(p=>hit(p)>=4))
 for(let y of x.success){eq(y.hits,hit(y.pool));eq(y.shared,y.pool.filter(n=>w.m0Pool.includes(n)));eq(y.onlySuccess,y.pool.filter(n=>!w.m0Pool.includes(n)));eq(y.onlyM0,w.m0Pool.filter(n=>!y.pool.includes(n)))}
 if(w.J5)eq(full.find(z=>z.issue==x.issue),{...x,fullSuccess:x.success.filter(t=>t.hits==5)})
}
near(sum(V.map(w=>w.q4)),90.673695137879);near(blocks.all.R_density4.sum.point,4.654723151385);eq(sum(V.map(w=>w.Y4)),25);eq(sum(V.map(w=>w.Y5)),0)
let expected=require('./blocks')(W,true)
for(let g of segs)for(let [k,v] of Object.entries(expected[g])){delete v.sum.p;if(k=='S')delete v.mean.p}
match(expected,blocks)
let tests=get('exploratory_tests'),last=0
tests.forEach((x,i)=>{let [g,type,k]=x.id.split('.');eq(x.p,type=='block'?blocks[g][k].mean.p:ref.segments[g][k].twoSided);last=Math.max(last,Math.min(1,x.p*(tests.length-i)));near(last,x.holm)})
let injections=[]
function inject(name,base,change,check){
 check(base)
 let obj=structuredClone(base);change(obj);let detected=false
 try{check(obj)}catch(e){detected=true}
 injections.push({name,mode:'in-memory mutation',baselinePassed:true,detected});save('injection_tests',injections);assert(detected,name)
}
let p=pools.get(V[0].issue).frontier,v=nums.slice(0,35),member=z=>membership(z,V[0].issue),num=x=>numbers(x,V[0],0)
inject('篡改号码',p,x=>x[0][0]=36,member)
inject('重复池',p,x=>x[1]=x[0],member)
inject('遗漏池',p,x=>x.pop(),member)
inject('错误共识度',v,x=>x[1].C-=.01,num)
inject('分层分母',strata.all,x=>x.C1.windows--,x=>group('all',x))
inject('错误配对',pairsIn[0],x=>x.rows[0][1]=x.rows[0][2],x=>paired(x,V[0],v,'L1'))
inject('错误时间顺序',W,x=>[x[0],x[1]]=[x[1],x[0]],timeline)
inject('错误区间',blocks.all.D,x=>x.mean.ci95[1]+=.01,x=>match(expected.all.D,x))
inject('删除零共识号码',v,x=>x.splice(x.findIndex(t=>!t.F),1),num)
inject('混入26149',W,x=>x.at(-1).issue='26149',timeline)
inject('贡献联动',V[0],x=>{x.A+=.1;x.B-=.1},x=>numbers(v,x,0))
console.log('blocks and injections OK')
let calibration={}
for(let g of segs){
 calibration[g]={}
 for(let [key,z] of Object.entries(ref.segments[g])){
 let rows=choose(V,g),k=+key.at(-1)
 if(key=='G41')rows=rows.filter(x=>x.G4=='G41')
 else if(k)rows=rows.filter(x=>x['I'+k])
 let varSum=sum(rows.map(w=>key=='D'?w.varS:key=='B'?w.varB:key=='G41'?w.missReference.variance:w['conditional'+k][key.startsWith('S')?'varS':'varDensity']))
 eq(z.windows,rows.length)
 let sd=Math.sqrt(varSum)/rows.length,mc=sd/Math.sqrt(ref.replicates)
 assert(Math.abs(z.referenceMean)<=6*mc+1e-10)
 calibration[g][key]={analyticSD:sd,meanSE:mc,observedSimulationMean:z.referenceMean}
 }
}
save('reference_check',calibration)
let replay=require('./condition').simulate(V,pre,pools);eq(replay,ref)
save('final_audit',{status:'PASS',node:process.version,platform:process.platform,arch:process.arch,time:new Date(),inputs:Object.keys(src.audit).length,timeline:W.length,empty:seg.all.empty,valid:V.length,pools:seg.all.poolCount,numbers:nums.length,opportunities:high.length,miss:miss.length,full:full.length,fullPools:sum(full.map(w=>w.fullSuccess.length)),checks:['SHA-256 and frozen/dynamic isolation','R12 corrected input and B1','raw NPZ roles, counts, distances','all pool membership, 35 counts, D A B, finite variance','pair eligibility and three-level weighting','strata and segments','unconditional coefficients and conditional opportunity moments by direct pool subsets','high hit cases and set differences','simulation replay and Holm','independent block summation'],injections:injections.length,failed:injections.filter(x=>!x.detected).length})
console.log('PASS')

