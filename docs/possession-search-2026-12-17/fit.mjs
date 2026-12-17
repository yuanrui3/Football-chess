import assert from 'node:assert/strict';
import {r,code,json,save,start,event,view,seed,sign,hash,read} from './arena.mjs';
import {carrier} from './plays.mjs';
import {features,names,dot}from'./features.mjs';
const jobs=json('selfplay-lock.json').jobs;
let samples=[],test=[],goals=0;
const ids=new Set(json('reference-lock.json').jobs.map(j=>j.seed));
const records=[];
for(const j of jobs){
 assert(!ids.has(j.seed));
 const f='learn/'+j.id+'.json';records.push(hash(read(f)));
 const {trace}=json(f);
 let s=start(j);
 const hold=seed('check/'+j.id)%5===0;
 for(const [i,[a,h,x]] of trace.entries()){
  const p=carrier(s);
  if(s.phase==='defendMove'&&p&&!s.restart&&!s.positionBudget.normalUsed&&!s.positionBudget.pawnUsed&&!r.tacticalTackleRisk(s,p)){
   const shot=r.tacticalShots(s,p.team,true);
   const y=trace.slice(i,i+20).reduce((z,t,k)=>z+t[2]*sign(p.team)*.97**k,0);
   const x=features(s,p,shot);
   assert(x.length===names.length&&x.every(Number.isFinite));
   (hold?test:samples).push({id:j.id,x,y});
  }
  const v=event(s,a);assert.equal(code(view(v.t)).slice(0,16),h);assert.equal(x,v.x||0);goals+=Math.abs(x);
  s=v.t;
 }
}
// Small ridge fit, no library dependency. The intercept is unpenalized.
function solve(rows,l2){
 const m=names.length+1, a=Array.from({length:m},()=>new Float64Array(m+1));
 for(const {x,y}of rows){
  const f=[1,...x,y];for(let i=0;i<m;i++)for(let k=0;k<=m;k++)a[i][k]+=f[i]*f[k];
 }
 for(let i=1;i<m;i++)a[i][i]+=l2;
 for(let i=0;i<m;i++){
  const q=a[i][i];assert(q>0);
  for(let k=i;k<=m;k++)a[i][k]/=q;
  for(let j=0;j<m;j++)if(j!==i){const p=a[j][i];for(let k=i;k<=m;k++)a[j][k]-=p*a[i][k]}
 }
 return a.map(v=>v[m]);
}
const mean=arr=>arr.reduce((x,y)=>x+y,0)/arr.length;
const base=mean(samples.map(d=>d.y)),w=solve(samples,20);
const rmse=fn=>Math.sqrt(mean(test.map(d=>(d.y-fn(d))**2)));
const model={names,w,source:code(records),trainGames:new Set(samples.map(d=>d.id)).size,checkGames:new Set(test.map(d=>d.id)).size,train:samples.length,validation:test.length,allXG:goals,
  trainMean:base,testMean:mean(test.map(d=>d.y)),constant:rmse(()=>base),fit:rmse(d=>dot(w,d.x))};
save('model.json',model);console.log(model)
