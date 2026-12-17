// A development-only corpus, paired with neither held-out evaluation arm.
// Both sides use the same possession planner. Use different opponents and
// asymmetries to cover defensive replies and clock situations.
import {r,schedule,start,stock,draw,event,live,view,code,pool,lock,seed}from'./arena.mjs';
import {make} from './beta.mjs';
import {isMainThread} from 'node:worker_threads';
const jobs=[];
for(let j=0;j<4;j++){
 const mode=['mirror','casual','short','mirror'][j];
 jobs.push(...schedule('learn'+j,[mode]));
}
jobs.sort((a,b)=>seed('mix/'+a.id)-seed('mix/'+b.id));
function run(j){
 const control=[make('beta','casual'),make('beta','casual')];
 const trace=[];let s=start(j);
 for(let i=0;live(s,i);i++){
  const v=view(s),t=r.currentTeam(v),pick=draw(j,i,t),own=j.side===t;
  const a=own||j.opponent==='mirror'?control[+own](v,i,pick).action:
   j.opponent==='short'?r.analyzeTacticalAction(v,{maxDepth:1,nodeLimit:40,extensions:false,selectionSeed:pick}).action:
   stock(v,i,pick,'casual').action;
  const {t:next,x}=event(s,a);trace.push([a,code(view(next)).slice(0,16),x||0]);s=next;
 }
 return {job:j,trace};
}
if(isMainThread)lock('selfplay-lock.json',['arena.mjs','plays.mjs','beta.mjs','runs.mjs','selfplay.mjs'],{jobs});
pool(import.meta.url,'learn',jobs,run,+process.argv[2]||4)
