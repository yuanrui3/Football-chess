// Score the three post hoc component removals. The unit for each contrast
// is a complete matched game. Each opponent contributes equal weight.
import assert from 'node:assert/strict';
import {seed,json,read,hash,code,start,save,view,r,event,live} from './arena.mjs';
const plan=json('ablation-lock.json'),primary=json('pairs.json');
const extra=json('fallback-lock.json');assert.deepEqual(extra.jobs,plan.jobs);
for(const [p,digest]of Object.entries(extra.files))assert.equal(hash(read(p)),digest);
for(const [p,digest] of Object.entries(plan.files))assert.equal(hash(read(p)),digest);
const checks={traces:0,actions:0,shots:0};
const digests=[];
function score(g,j,removed){
 assert.deepEqual(g.job,j);
 let s=start(j),xf=0,xa=0,knight=0,pen=0;
 for(const [i,[a,rng,h,x,n,ms,t,phase,method]]of g.trace.entries()){
  assert(live(s,i));assert.equal(t,r.currentTeam(s));assert.equal(s.phase,phase);
  if(removed&&j.side===t)assert(!['counter','stage'].includes(method));
  const q=event(s,a);
  assert.equal(q.t.randomState,rng);assert.equal(h,code(view(q.t)).slice(0,16));
  assert(Math.abs(q.x-x)<1e-10);
  if(s.phase==='keeperReact'){
   if(s.pendingShot.scoringTeam===j.side){
    xf+=Math.abs(x);
    if(s.pendingShot.shooterType==='N'&&!s.pendingShot.penalty)knight++;
    if(s.pendingShot.penalty)pen++;
   }else xa+=Math.abs(x);
   checks.shots++;
  }
  s=q.t;checks.actions++;
 }
 checks.traces++;digests.push(code(g));
 assert(!live(s,g.trace.length));assert.equal(g.final,code(s));assert.deepEqual([xf,xa],g.xg);
 return {net:xf-xa,xf,xa,knight,pen,gd:g.goals[0]-g.goals[1]};
}
const rows=plan.jobs.map(j=>{
 const g=json('ablation/'+j.id+'.json'),b=primary.find(z=>z.id===j.id);
 return {id:j.id,opponent:j.opponent,full:b.candidate.net,noRun:score(g.noRun,j,true),noFit:score(g.noFit,j,false),fastOnly:score(json('fallback/'+j.id+'.json'),j,false)};
});
const sum=x=>x.reduce((p,q)=>p+q,0),mean=x=>sum(x)/x.length;
function contrast(arr,key){
 const effect=q=>q.full-q[key].net;
 let z=seed('abl-'+key);
 const groups=Object.values(Object.groupBy(arr,t=>t.opponent)).map(g=>g.map(effect));
 const values=new Float64Array(20000);
 for(let b=0;b<values.length;b++){
  let s=0;
  for(const g of groups)for(let i=0;i<g.length;i++){
   z=(Math.imul(z,1664525)+1013904223)>>>0;
   s+=g[Math.floor(g.length*z/4294967296)];
  }
  values[b]=s/arr.length;
 }
 values.sort();
 return {n:arr.length,full:mean(arr.map(v=>v.full)),reduced:mean(arr.map(v=>v[key].net)),effect:mean(arr.map(effect)),ci:[values[499],values[19499]],
   penaltyShots:sum(arr.map(v=>v[key].pen)),nonPenaltyKnight:sum(arr.map(v=>v[key].knight)),
   changedXG:arr.filter(v=>Math.abs(effect(v))>1e-10).length};
}
const both=a=>({staging:contrast(a,'noRun'),fit:contrast(a,'noFit'),planner:contrast(a,'fastOnly')});
const out={checks,digest:code(digests),description:'Full minus reduced on the same 72 seeds from two primary strata. Positive values favor the component. Exploratory, no multiplicity adjustment.',overall:both(rows),
 byOpponent:Object.fromEntries(Object.entries(Object.groupBy(rows,x=>x.opponent)).map(([k,g])=>[k,both(g)]))};
console.log(JSON.stringify(out));
save('components.json',{...out,rows});
