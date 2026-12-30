const fs=require('fs'),path=require('path'),assert=require('assert/strict'),eq=assert.deepEqual,sha=f=>require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const dir=__dirname,root=path.resolve(process.env.R13_ROOT||path.join(dir,'..')),original=path.join(root,'R13_最高K前沿号码共识度与实际开奖关联研究'),snap=path.join(dir,'动态快照_26149')
process.env.R13_ROOT=root;process.env.R13_DYNAMIC=snap
const sum=a=>a.reduce((p,x)=>p+x,0),avg=a=>a.length?sum(a)/a.length:null,stats=a=>({n:a.length,sum:sum(a),mean:avg(a)}),seq=n=>Array.from({length:n},(_,i)=>i),obj=(a,f)=>Object.fromEntries(a.map(x=>[x,f(x)])),near=(x,y)=>assert(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<1e-8,JSON.stringify([x,y])),save=(n,x)=>fs.writeFileSync(path.join(dir,'R13A_'+n+'.json'),JSON.stringify(x,null,2)+'\n')
const stages=['all','early','late'],levels=['L1','L2','L3','L4'],layers=seq(7).map(i=>'C'+i),select=(v,g)=>g=='all'?v:v.filter(w=>w.segment==g)
const metrics='S D A B pairL1 pairL2 pairL3 pairL4 C0 C1 C2 C3 C4 C5 C6 missGap missDelta linear4 rest4 condLin4 condRest4 R_frontier4 R_opportunity4 R_density4 condS4 linear5 rest5 condLin5 condRest5 R_frontier5 R_opportunity5 R_density5 condS5'.split(' '),sims='D B S4 density4 S5 density5 G41'.split(' ')
function input(){
 let manifest=path.join(original,'SHA256SUMS.txt');eq(sha(manifest),'1406676abfbe0293289ac957d654f1514fba411ddc7f0dae926c4d6cb5aeea23')
 let hashes=Object.fromEntries(fs.readFileSync(manifest,'utf8').trim().split(/\r?\n/).map(line=>{let [h,n]=line.split('  ');return [n,h.toLowerCase()]}))
 eq(Object.keys(hashes).length,33)
 for(let [n,h] of Object.entries(hashes))eq(sha(path.join(original,n)),h)
 let src=require(path.join(original,'source.js')).load()
 eq(Object.keys(src.audit).length,21)
 let old=JSON.parse(fs.readFileSync(path.join(original,'R13_input_audit.json')))
 for(let [key,x] of Object.entries(src.audit)){eq(x.sha256,old[key].sha256);eq(sha(x.path),x.sha256)}
 return {src,inputs:{manifestSHA256:sha(manifest),originalFiles:hashes,inputs:src.audit,dynamic:src.update,snapshot:obj(['dlt_history.csv','dlt_all.csv'],n=>({sha256:sha(path.join(snap,n)),readonly:(fs.statSync(path.join(snap,n)).mode&128)==0})),source:'R13 input_lock + corrected R12 hashes + original input audit'}}
}
module.exports={fs,path,assert,eq,sha,dir,original,root,snap,sum,avg,stats,seq,obj,near,save,stages,levels,layers,select,metrics,sims,input}
