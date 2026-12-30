const {a,r,orig,one,ten,eleven,details,high,audit,size,save,assert,fs,sha}=require('./inputs')
const get=n=>JSON.parse(fs.readFileSync('R12_'+n+'.json')),lines=n=>fs.readFileSync('R12_'+n+'.jsonl','utf8').trim().split('\n').map(JSON.parse),eq=(x,y)=>assert.deepEqual(x,y),near=(x,y)=>assert(Math.abs(x-y)<1e-8,[x,y].join('/')),sum=v=>v.reduce((s,x)=>s+x,0)
let W=lines('perwindow'),V=W.filter(x=>!x.empty),F=lines('frontier_audit'),H=lines('coverage_histogram'),S=lines('opportunity_space'),T=get('strata_summary'),B=get('block_bootstrap'),G=get('segment_summary'),D=get('density_reference'),N=324632
eq(JSON.parse(JSON.stringify(audit)),get('input_audit'))
eq([W.length,V.length,F.length,H.length,S.length,one.size,ten.size,eleven.size,high.size],[1490,1486,1486,1486,1486,1486,1486,1490,101])
function time(w,i){
 let issue=String.fromCharCode(...Array.from({length:5},(_,j)=>a.issue.readUInt32LE(i*20+j*4)))
 eq(w.issue,issue);eq(issue,r[i].issue);eq(w.segment,issue<'22001'?'early':'late');eq(w.structure,r[i].P4.structure);eq(w.actual,r[i].actual)
 let idx=0,prev=0
 w.actual.forEach((n,j)=>{assert(n>prev&&n<=35);for(let t=prev+1;t<n;t++){let c=1;for(let u=1;u<=4-j;u++)c=c*(36-t-u)/u;idx+=c}prev=n})
 eq(idx,orig.get(issue).actual_ci);eq(+r[i].actual_code,orig.get(issue).actual_code)
 if(i)assert(issue>W[i-1].issue&&orig.get(issue).t==orig.get(W[i-1].issue).t+1)
 eq(!!w.empty,!r[i].P4.one_size);if(w.empty)eq(w.structure,20201)
}
function member(f){
 eq(f.pools,ten.get(f.issue).frontier);eq(new Set(f.pools.map(String)).size,f.frontierSize)
 for(let p of f.pools)assert(p.length==9&&p.every((n,i)=>Number.isInteger(n)&&n>0&&n<=35&&(!i||n>p[i-1])))
}
function coverage(h,s,w,k){
 let m=w.frontierSize,v=h['H'+k],z=s['k'+k],L=N-v[0],c=k==4?3402:126
 eq(v.length,m+1);eq(sum(v),N);eq(sum(v.map((n,i)=>n*i)),c*m);eq(z.L,L);eq(w['L'+k],L);near(z.q,L/N);near(z.d,c/L);near(z.q*z.d,c/N)
 near(z.q,w['q'+k]);near(z.d,w['d'+k]);eq(z.maxJ,v.findLastIndex(x=>x>0));near(z.meanJ,c*m/L)
 for(let [key,ct] of Object.entries({single:v[1],multiple:L-v[1],halfOrMore:sum(v.slice(Math.ceil(m/2))),all:v[m]})){eq(z[key].count,ct);near(z[key].share,ct/L)}
}
function outcome(w,k){
 let p=ten.get(w.issue).frontier,A=new Set(r[index.get(w.issue)].actual),hit=v=>sum(v.map(n=>+A.has(n))),j=p.filter(v=>hit(v)>=k).length,Y=+(hit(one.get(w.issue).m0Pool)>=k),s=j/p.length,b=(k==4?3402:126)/N,d=b/w['q'+k],I=+(j>0)
 eq(w['J'+k],j);eq(w['I'+k],I);eq(w['Y'+k],Y);eq(w['G'+k],'G'+k+(!j?0:!Y?1:j==p.length?3:2))
 for(let [key,v] of Object.entries({s,residual:I-w['q'+k],R_total:Y-b,R_opportunity:I*d-b,R_density:s-I*d,R_decision:Y-s,R_frontier:s-b}))near(w[key+k],v)
 near(w['R_total'+k],w['R_opportunity'+k]+w['R_density'+k]+w['R_decision'+k]);near(w['R_frontier'+k],w['R_opportunity'+k]+w['R_density'+k])
 near(eleven.get(w.issue).B1[k==4?'ge4':'eq5'],s)
}
let index=new Map(r.map((x,i)=>[x.issue,i])),count=0
W.forEach(time);eq([W[0].issue,W[740].issue,W[741].issue,W.at(-1).issue],['17001','21150','22001','26147'])
eq(W.filter(x=>x.empty).map(x=>x.issue),['21046','22043','25002','26147'])
for(let [i,w] of V.entries()){
 let f=F[i],u=w.issue,t=index.get(u),p=r[t].P4,x=one.get(u),e=eleven.get(u)
 member(f);eq([f.issue,H[i].issue,S[i].issue,S[i].offsetBytes],[u,u,u,i*N/8]);eq(f.pools,e.pools)
 eq([w.activeCount,w.Kmax,w.path,w.candidateCount,w.frontierSize,w.searchType,w.m0Pool,w.m0Hit],[p.active,p.cover,p.path,p.one_size,p.frontier,p.exact_search?'exact':'heuristic',p.center9.pool,p.center9.hit])
 eq([x.active,x.maxK,x.path,x.candidates,x.frontierDedup,x.exactSearch,x.m0Pool,x.hit0],[p.active,p.cover,p.path,p.one_size,p.frontier,p.exact_search,p.center9.pool,p.center9.hit])
 eq(w.size,size(w.frontierSize));eq(e.m0,w.m0Pool)
 let start=a.ptr.readInt32LE(t*4)*5,end=a.ptr.readInt32LE(t*4+4)*5,ranking=[]
 for(let pool of f.pools){
 let flags=new Uint8Array(36),K=0;pool.forEach(n=>flags[n]=1)
 for(let j=start;j<end;j+=5){let ok=1;for(let l=j;l<j+5;l++)ok&=flags[a.nums[l]];K+=ok}
 eq(K,w.Kmax)
 let score=sum(pool.map(n=>[1000,100,10,1][Math.abs(a.pos[t*35+n-1]-4)])),d=details[count++]
 eq([d.issue,d.pool,d.hit,d.score],[u,pool,pool.filter(n=>w.actual.includes(n)).length,score]);ranking.push({score,pool})
 }
 ranking.sort((x,y)=>{if(x.score!=y.score)return y.score-x.score;for(let j=0;j<9;j++)if(x.pool[j]!=y.pool[j])return x.pool[j]-y.pool[j];return 0})
 eq(ranking[0].pool,w.m0Pool);assert(w.L4>=w.L5&&w.J4>=w.J5)
 for(let k of [4,5]){coverage(H[i],S[i],w,k);outcome(w,k)}
 if(w.I4){let h=high.get(u);eq([h.G4,h.G5,h.successCount,h.actual],[w.G4,w.G5,w.J4,w.actual])}
}
eq(count,33181);eq(count,details.length);eq(V.filter(w=>w.searchType=='exact').length,15);eq(V.filter(w=>w.frontierSize<2).length,0)
eq(lines('highhit_windows'),V.filter(w=>w.I4));eq(lines('G41_cases'),V.filter(w=>w.G4=='G41'))
eq(V.filter(w=>w.J5).map(w=>[+w.issue,w.J5,w.frontierSize]),[[17039,1,16],[19121,1,28],[22022,1,27],[22062,1,19],[23003,2,36],[26128,2,16],[26129,1,17]])
eq(get('fullhit_cases'),V.filter(w=>w.J5).map(w=>({...w,success:ten.get(w.issue).frontier.filter(p=>w.actual.every(n=>p.includes(n))).map(pool=>({pool,m0Only:w.m0Pool.filter(n=>!pool.includes(n)),successOnly:pool.filter(n=>!w.m0Pool.includes(n))}))})))

function group(x,v,k){
 eq(x.valid,v.length)
 for(let j=0;j<4;j++){let c='G'+k+j;eq(x.classes[c],v.filter(w=>w['G'+k]==c).length)}
 for(let [key,m] of Object.entries(x.metrics)){let s=sum(v.map(w=>w[key+k]));near(s,m.sum);near(s/v.length,m.mean)}
 let m=x.metrics;near(m.R_total.sum,m.R_decision.sum+m.R_frontier.sum);near(m.R_frontier.sum,m.R_opportunity.sum+m.R_density.sum)
 eq(x.I,m.I.sum);eq(x.Y,m.Y.sum);near(x.Q,m.q.sum)
}
function segment(x,g){
 let v=W.filter(w=>g=='all'||w.segment==g)
 eq(x.originalN,v.length);eq(x.validN,v.filter(w=>!w.empty).length);eq(x.emptyIssues,v.filter(w=>w.empty).map(w=>w.issue));eq(x.emptyN,x.originalN-x.validN)
}
let pq=get('opportunity_reference'),ps=get('decision_reference'),dec=get('contribution_decomposition')
for(let k of [4,5]){
 for(let [key,strata] of Object.entries(T)){
 let groups=Object.values(strata).map(z=>z[k]);eq(sum(groups.map(x=>x.valid)),V.length)
 for(let [s,z] of Object.entries(strata))group(z[k],V.filter(w=>String(w[key])==s),k)
 for(let f in G.all[k].metrics)near(sum(groups.map(z=>z.metrics[f].sum)),G.all[k].metrics[f].sum)
 }
 for(let [g,x] of Object.entries(G)){
 segment(x,g);let v=V.filter(w=>g=='all'||w.segment==g);group(x[k],v,k)
 for(let [f,m] of Object.entries(dec[g][k])){let values=v.map(w=>w[f+k]);near(m.sum,sum(values));eq(m.positive,values.filter(y=>y>0).length);eq(m.negative,values.filter(y=>y<0).length);near(m.positiveSum+m.negativeSum,m.sum)}
 for(let [z,f] of [[pq[g][k],'q'],[ps[g][k],'s']]){
 near(sum(z.pmf),1);near(sum(z.pmf.map((p,j)=>p*j)),sum(v.map(w=>w[f+k])));near(z.expected,sum(v.map(w=>w[f+k])));near(z.variance,sum(z.pmf.map((p,j)=>p*(j-z.expected)**2)));near(z.upper,sum(z.pmf.slice(z.observed)));near(z.lower,sum(z.pmf.slice(0,z.observed+1)))
 }
 let d=D[g][k],cases=v.filter(w=>w['I'+k]);eq(d.n,cases.length)
 for(let [i,w] of cases.entries()){
 let h=H[V.indexOf(w)]['H'+k],z=d.cases[i];eq(z.issue,w.issue);near(z.expected,w['d'+k]);near(z.variance,sum(h.map((n,j)=>n*j*j))/w['L'+k]/w.frontierSize**2-z.expected**2)
 }
 near(d.expected,sum(cases.map(w=>w['d'+k])));near(d.deviation,x[k].metrics.R_density.sum)
 }
}
eq(Object.values(G.all.hitDistribution),[284,597,442,138,25,0]);eq(sum(V.map(x=>x.m0Hit)),1995)
eq(Object.values(G.all[4].classes).slice(1),[76,23,2]);eq(Object.values(G.all[5].classes).slice(1),[7,0,0])
eq([G.early[4].I,G.early[4].Y,G.late[4].I,G.late[4].Y],[36,12,65,13])
for(let [k,b,t,f] of [[4,22.424265756443,9.427376229084,6.851641985527],[5,.427261986666,-.576763843367,-.149501856701]]){near(ps.all[k].expected,b);near(dec.all[k].R_total.sum,t);near(dec.all[k].R_frontier.sum,f)}
let blocks=require('./checkBlocks')
blocks(W,B)
let tests=[]
function inject(name,obj,change,check){
 let copy=structuredClone(obj);change(copy);let detected=false
 try{check(copy)}catch(e){if(e.code!='ERR_ASSERTION')throw e;detected=true}
 tests.push({name,detected});save('injection_tests',tests);assert(detected,name)
}
inject('时间倒序',W.slice(0,2),x=>x.reverse(),x=>time(x[0],0))
inject('重复池',F[0],x=>x.pools[1]=x.pools[0],member)
inject('遗漏池',F[0],x=>x.pools.pop(),member)
inject('重数',H[0],x=>x.H4[1]++,x=>coverage(x,S[0],V[0],4))
inject('空间',S[0],x=>x.k5.L++,x=>coverage(H[0],x,V[0],5))
inject('实际J',V[0],x=>x.J4++,x=>outcome(x,4))
inject('贡献联动',V[0],x=>{x.R_opportunity4+=.1;x.R_density4-=.1},x=>outcome(x,4))
inject('分段分母',G.early,x=>x.originalN++,x=>segment(x,'early'))
inject('分层清零',T.segment.early[4],x=>Object.keys(x.classes).forEach(c=>x.classes[c]=0),x=>group(x,V.filter(w=>w.segment=='early'),4))
inject('区块区间',B,x=>x.all.R_total4.mean.ci95[0]+=.01,x=>blocks(W,x))
console.log('checks',tests.length)
require('./enumerate')(H)
let files=fs.readdirSync('.').filter(x=>/\.(js|jsonl?|txt|bin)$/.test(x)&&x!='R12_final_audit.json')
save('final_audit',{status:'PASS',node:process.version,os:[process.platform,require('os').release(),process.arch],time:new Date(),hashes:audit.hashes.filter(x=>x.match).length,arrays:Object.keys(audit.arrays).length,original:W.length,valid:V.length,pools:count,preselected:Object.keys(require('./R12_sample.json')).length,independentWindows:H.length,drawsChecked:N*H.length,tests:tests.length,failed:tests.filter(x=>!x.detected).length,checks:['timeline and empty windows','original draw index','pool identity, legality, K, M0, R11 details','both histograms and full sets','q*d, actual J, contributions','strata, checkpoints, full cases','conditional moments','bootstrap prefix replay'],sha256:Object.fromEntries(files.map(f=>[f,sha(fs.readFileSync(f))]))})
console.log('PASS')
