const {fs,eq,file,put,R,idx,sum,zero,input,S,P,M,U}=require('./io')
const {h,audit}=input();put('输入审计',audit)
const pairs=M.pairs.map(p=>p.map(x=>x-1)),map=R('研究计划').map
function tier(f,k){
 let v=x=>k==='perm'?(5*x+3)%12:k==='big'?-x:x
 let sort=(a,fn)=>a.slice().sort((i,j)=>fn(i)-fn(j)||v(i)-v(j))
 let r=sort(U,x=>-f[x]),m=sort(r.slice(2,10),x=>Math.abs(2*f[x]-11)).slice(0,2),b=r.slice(2,10).filter(x=>!m.includes(x))
 return U.map(x=>[r.slice(0,2),b.slice(0,3),m,b.slice(3),r.slice(-2)].findIndex(y=>y.includes(x))).join('')
}
function branch(w,k){
 let f=zero(12);for(let a of w)for(let x of a[2])f[x]++
 let old=tier(f,k),labels=pairs.map((p,j)=>{
 let g=f.slice();for(let x of w[0][2])g[x]--;for(let x of p)g[x]++
 let n=tier(g,k),a=zero(6),l=p.map(x=>{a[map[old[x]][n[x]]]++;return 5*old[x]+Number(n[x])}).sort((a,b)=>a-b)
 return [j,S.indexOf(a.join('')),P.indexOf(25*l[0]+l[1])]
 })
 let counts=[{},{}];for(let r of labels)for(let q of [0,1]){let o=counts[q],j=r[q+1];o[j]=(o[j]||0)+1}
 return {old,labels,counts}
}
let fd=fs.openSync(file('回代.jsonl'),'w')
for(let i=0;i<1490;i++){
 let w=h.slice(i,i+33),a=branch(w,'small'),big=branch(w,'big'),perm=branch(w,'perm')
 let pools=[1,2].map(k=>{let hist=zero(7),v=zero(66)
 for(let e of M.edges){let n=new Set(e.map(j=>a.labels[j][k])).size;hist[n]++;for(let j of e)v[j]+=n}
 return {hist,v}})
 let draw=h[i+33][2],id=pairs.findIndex(p=>p.join()===draw.join())
 fs.writeSync(fd,JSON.stringify({issue:h[i+33][0],window:w.map(r=>r[0]),removed:w[0][0],a,big,perm,pools,id})+'\n')
}
fs.closeSync(fd)
put('随机基准',{den:66,pairs:66,pools:495,hits:[210,240,45],mean:2/3,ge1:38/66,full:1/11,union:'k个不同池的并集按不同二码数/66；随机不放回k池为1−C(450,k)/C(495,k)，不与单池比较',two:1-450*449/(495*494)})
require('./分析')()
