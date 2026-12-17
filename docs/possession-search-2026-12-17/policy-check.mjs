import {r,json,draw,start,event}from'./arena.mjs';
import {createPossession}from'./policy.mjs';
import assert from 'node:assert/strict';
const jobs=json('freeze.json').jobs;
let decisions=0,plans=0;
for(const side of ['white','black'])for(const opponent of ['tactical','fast','casual']){
 const j=jobs.find(q=>q.opponent===opponent&&q.side===side),record=json('challenger/'+j.id+'.json');
 const pick=createPossession();
 let s=start(j);
 for(const [i,[a,,,,,,t,,method]]of record.trace.entries()){
  assert.equal(t,r.currentTeam(s));
  if(t===side){
   const obscured={...s,log:['omitted'],lastAction:null,randomState:1234+i};
   const result=pick(obscured,i,draw(j,i,t));
   assert.deepEqual(result.action,a);assert.equal(result.stats.method||'native',method);
   decisions++;if(method==='continue')plans++;
  }
  s=event(s,a).t;
 }
}
assert(plans>0);
console.log({matches:6,decisions,plans});
