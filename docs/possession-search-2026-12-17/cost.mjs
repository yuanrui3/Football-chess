// Blind to outcomes. Re-run both policies at the same public position.
// Intentionally deny the planner its queue on this panel as a stress test.
import {json,save,seed,view,start,draw,stock,r,event,schedule,hash,read,lock,pool,code} from './arena.mjs';
import {isMainThread}from'node:worker_threads';
import assert from'node:assert/strict';
const cfg=json('final.json'),{make}=await import('./'+cfg.planner+'.mjs');
const jobs=schedule('test'),group=p=>['kickoff','kick','keeperRelease'].includes(p)?'kick':p;
const categories=['kick','attackMove','defendMove'];
function generate(j){
 const record=json('reference/'+j.id+'.json'),trace=record.trace;
 const times=[];
 for(const field of categories){
  const eligible=trace.flatMap((q,i)=>q[6]===j.side&&group(q[7])===field?[i]:[]);
  if(!eligible.length)continue;
  const i=eligible[seed('timing/'+j.id+'/'+field)%eligible.length];
  let s=start(j);for(const [a]of trace.slice(0,i))s=event(s,a).t;
  const v=view(s),u=draw(j,i,j.side);
  const order=seed('time-order/'+j.id+'/'+i)%2===0?['native','challenge']:['challenge','native'];
  const row={i,field,order,phase:s.phase};
  for(const label of order){
   const f=label==='native'?stock:make(cfg.planner,cfg.native);
   const c0=process.threadCpuUsage(),t0=performance.now();
   const {action,stats}=f(v,i,u);
   const elapsed=performance.now()-t0,delta=process.threadCpuUsage(c0);
   const cpu=(delta.system+delta.user)/1000;
   if(label==='native'){assert.deepEqual(action,trace[i][0]);assert.equal(stats.nodes,trace[i][4])}
   else event(s,action);
   row[label]={action,elapsed,cpu,method:stats.method||'native'};
   assert.equal(code(view(s)),code(v));
  }
  times.push(row);
 }
 return {job:j,times};
}
if(isMainThread){
 const f=json('freeze.json');
 for(const [p,h]of Object.entries(f.files))assert.equal(hash(read(p)),h);
 lock('timing-lock.json',['cost.mjs','freeze.json'],{question:'One hash-selected stock position per available decision group per test match, fresh controller with no planned actions cached. Both evaluated interleaved on the same worker, varying order by hash. Main cost ratio total challenger time / total native time. Verify exact replay of every native decision. CPU is secondary and coarsely quantized on Windows.'});
}
pool(import.meta.url,'timing',jobs,generate,+process.argv[2]||3)
