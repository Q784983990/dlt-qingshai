const {fs,read,file,idx,get,put,eq,sum,zero,S,P,M}=require('./io')
module.exports=function(){
let {add,finish}=require('./检验').tests(),records=read(file('回代.jsonl')).split('\n'),fd=fs.openSync(file('逐期样本外结果.jsonl'),'w')
let hist={a:[],big:[],perm:[]},sizes=[21,325],kind=['S','P'],sens=()=>({changed:0,old:0,actual:[0,0],hit:[0,0],dist:[0,0],tv:[0,0],labels:[0,0],delta:[zero(21),zero(325)],high:[0,0],budget:[0,0]})
let ctrl={big:sens(),perm:sens()},sums=sizes.map(n=>idx(n).map(()=>[0,0,0,0,0,0]))
function high(o){return +Object.keys(o).sort((a,b)=>o[b]-o[a]||a-b)[0]}
for(let i=0;i<1490;i++){
 let w=JSON.parse(records[i]),{issue,id,a,pools}=w,out={issue,train:{},scores:{},actual:a.labels[id].slice(1),categories:[],controls:{},poolHist:pools.map(x=>x.hist)}
 let errs={}
 for(let k of Object.keys(hist)){
 let z=w[k];errs[k]=sizes.map((n,q)=>idx(n).map(j=>+(z.labels[id][q+1]===j)-(z.counts[q][j]||0)/66))
 }
 function score(name,V){let m=sum(V)/66,v=sum(V.map(x=>(x-m)**2))/66;out.scores[name]=add(name,i,V[id],m,v<1e-24?0:v,V)}
 function center(v,k,key){let g={},b=w[key].labels.map(r=>r[k]);b.forEach((x,j)=>{g[x]=(g[x]||0)+v[j]});return v.map((x,j)=>x-g[b[j]]/w[key].counts[k-1][b[j]])}
 function train(name,l,r,key='a'){
 out.train[name]=[l,r-1]
 let z=w[key]
 for(let q of [0,1]){
 let weights=zero(sizes[q])
 for(let t=l;t<r;t++){let y=hist[key][t][q];for(let j=0;j<y.length;j++)weights[j]+=y[j]}
 let V=z.labels.map(x=>weights[x[q+1]]/Math.sqrt(r-l))
 score(name+'.'+kind[q],V)
 if(q)score(name+'.I',center(V,1,key))
 }
 }
 if(i>=33){train('A',i-33,i);train('B',0,i);for(let k of ['big','perm'])train(k,i-33,i,k)}
 if(i>=741)train('late',0,741)
 if(i>=745)train('half',0,745)
 let start=i-i%33;if(start%66===33 && start+33<=1490)train('alt',start-33,start)
 for(let q of [0,1]){
 let o=a.counts[q],j=a.labels[id][q+1],win=high(o),K=kind[q],m=o[win]/66,hit=+(j===win)
 out.scores['C.'+K]=[win,o[win],...add('C.'+K,i,hit,m,m*(1-m))]
 score('pool.'+K,center(pools[q].v.map(n=>n/45),2,'a'))
 let cats={}
 for(let t=0;t<sizes[q];t++){
 let n=o[t]||0,p=n/66,x=+(t===j),v=add(K+'.'+t,i,x,p,p*(1-p))
 if(n){
 let members=new Set();for(let r of a.labels)if(r[q+1]===t)for(let b of M.pairs[r[0]])members.add(b)
 let full=+(members.size*(members.size-1)===2*n)
 cats[t]=[n,...v,members.size,full]
 let s=sums[q][t];s[0]++;s[1]+=n;s[2]+=full;s[3]+=n*n;s[4]+=x*n;s[5]+=members.size
 }
 }
 out.categories.push(cats)
 for(let k of ['big','perm']){
 let b=w[k],c=ctrl[k],f=b.counts[q],u=high(f),y=+(b.labels[id][q+1]===u),diff=idx(sizes[q]).map(t=>(f[t]||0)-(o[t]||0)),tv=sum(diff.map(Math.abs))/132
 c.dist[q]+=+(tv>0);c.tv[q]+=tv;c.hit[q]+=+(y!==hit);c.high[q]+=y;c.budget[q]+=f[u];c.actual[q]+=+(b.labels[id][q+1]!==j)
 c.labels[q]+=b.labels.filter((r,t)=>r[q+1]!==a.labels[t][q+1]).length
 errs[k][q].forEach((d,t)=>c.delta[q][t]+=d)
 ;(out.controls[k]??=[]).push([b.labels[id][q+1],u,f[u],y,tv])
 }
 }
 for(let k of ['big','perm']){ctrl[k].changed+=+(a.old!==w[k].old);ctrl[k].old+=idx(12).filter(x=>a.old[x]!==w[k].old[x]).length}
 for(let k of Object.keys(hist))hist[k].push(errs[k])
 fs.writeSync(fd,JSON.stringify(out)+'\n')
}
fs.closeSync(fd)
let {stats,blocks}=finish();eq(stats.length,371)
put('统计检验',stats);put('区块重采样',blocks)
for(let q of [0,1])put(q?'完整路径样本外统计':'动作结构样本外统计',sums[q].map(([possible,count,complete,squares,actualSize,identities],j)=>({code:(q?P:S)[j],possible,count,complete,squares,actualSize,identities,...stats.find(x=>x.id===kind[q]+'.'+j)})))
put('并列规则敏感性',ctrl.big);put('号码重标记对照',ctrl.perm)
}


