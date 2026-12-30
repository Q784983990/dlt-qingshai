// Alternate opportunity calculation by subsets, no sweep over 35 choose 5.
const {eq,assert}=require('./source'),{sum,mean,near,seq}=require('./math')
module.exports=function(w,v,P){
 let J=new Map(),M=P.length
 for(let p of P){
 let bits=p.map(x=>2**(x-1))
 for(let i=0;i<6;i++)for(let j=i+1;j<7;j++)for(let l=j+1;l<8;l++)for(let t=l+1;t<9;t++){
 let base=bits[i]+bits[j]+bits[l]+bits[t]
 for(let n=1;n<=35;n++){
 let inside=p.includes(n);if(inside&&n<=p[t])continue
 let code=base+2**(n-1);J.set(code,(J.get(code)||0)+(inside?65537:1))
 }
 }}
 let moments={4:[0,0,0,0,0,0],5:[0,0,0,0,0,0]},miss=[],total=sum(v.filter(x=>x.m0).map(x=>x.C))
 for(let [mask,hits] of J){
 let s=0,a=0,z=0
 for(let i=0;mask;i++,mask=Math.floor(mask/2))if(mask%2){s+=v[i].C;if(v[i].m0){a++;z+=v[i].C}}
 for(let k of [4,5]){
 let n=k==4?hits%65536:hits>>>16;if(!n)continue
 let m=moments[k],y=n/M
 m[0]++;m[1]+=s;m[2]+=y;m[3]+=s*s;m[4]+=s*y;m[5]+=y*y
 }
 if(a<4)miss.push((s-z)/(5-a)-(total-z)/(9-a))
 }
 for(let k of [4,5]){
 let [n,x,y,xx,xy,yy]=moments[k];eq(n,w['L'+k]);if(!w['I'+k])continue
 let c=w['conditional'+k];eq(c.n,n);near(c.meanS,x/n);near(c.meanDensity,y/n);near(c.varS,xx/n-(x/n)**2);near(c.cov,xy/n-x*y/n/n);near(c.varDensity,yy/n-(y/n)**2)
 near(c.beta*c.varS,c.cov);near(w['condLin'+k],c.beta*(w.S-x/n));near(w['condRest'+k]+w['condLin'+k],w['s'+k]-y/n)
 }
 if(w.G4=='G41'){
 let gap=mean(v.filter(x=>x.actual&&!x.m0).map(x=>x.C))-mean(v.filter(x=>!x.actual&&x.m0).map(x=>x.C))
 near(w.missGap,gap);eq(miss.length,w.missReference.n);near(mean(miss),w.missReference.expected);near(gap-mean(miss),w.missDelta)
 }
}
