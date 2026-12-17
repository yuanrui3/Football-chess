// Secondary descriptions. Do not use these contrasts to reselect a policy.
import {r,start,seed,read,hash,code,json,save,event}from'./arena.mjs';
import assert from'node:assert/strict';
const sum=x=>x.reduce((a,b)=>a+b,0),mean=x=>sum(x)/x.length;
const rep=process.argv.includes('--replicate'),prefix=rep?'rep-':'',jobs=json(rep?'rep-lock.json':'freeze.json').jobs;
const summary=json(prefix+'results.json'),pairs=json(prefix+'pairs.json');
assert.equal(summary.reportHash,hash(read('report.mjs')));
const random=k=>{let z=seed('sensitivity/'+k);return ()=>((z=(Math.imul(1664525,z)+1013904223)>>>0)/4294967296)};
function speedCI(entries,tag){
 const groups=Object.values(Object.groupBy(entries,t=>t.opponent)),n=20000;
 const ratios=new Float64Array(n),rand=random(tag);
 for(let i=0;i<n;i++){
  let a=0,b=0;
  for(const group of groups)for(let j=0;j<group.length;j++){
   const item=group[Math.floor(rand()*group.length)];
   a+=item.native;b+=item.planner;
  }
  ratios[i]=b/a;
 }
 ratios.sort();
 return {ratio:sum(entries.map(t=>t.planner))/sum(entries.map(t=>t.native)),ci:[ratios[499],ratios[19499]]};
}
function times(){
 if(rep)return speedCI(pairs.map(p=>({opponent:p.opponent,native:p.base.ms,planner:p.candidate.ms})),'replicate');
 const pin=json('timing-lock.json');
 for(const [p,digest]of Object.entries(pin.files))assert.equal(hash(read(p)),digest);
 const a=jobs.map(j=>{
  const {times:z}=json('timing/'+j.id+'.json');
  return {opponent:j.opponent,native:sum(z.map(t=>t.native.elapsed)),planner:sum(z.map(t=>t.challenge.elapsed))};
 });
 return speedCI(a,'test');
}
const counts=()=>({shots:{},masked:0,penalty:0,knightNonPenalty:0,oppRed:0,red:0,yellow:0,ownFouls:0,drawn:0,
 keeperMissedTackleOnN:0,denials:0,otherDefenseMoves:0,knightTacklesEscaped:0,knightTacklesLost:0,knightFouled:0,ms:[]});
const base=counts(),candidate=counts(),digests=[];
function inspect(record,o){
 const {job,trace}=record;
 let s=start(job);digests.push(code(record));
 for(const [a,,,,,ms,t,phase,method]of trace){
  const {t:next}=event(s,a),reason=next.lastAction?.type;
  const piece=s.pieces.find(p=>p.id===a.pieceId);
  if(t!==job.side&&phase==='defendMove'){
   if(method==='deny')o.denials++;else o.otherDefenseMoves++;
   const carrier=s.pieces.find(p=>p.id===s.ball.carrierId);
   if(carrier?.type==='N'&&carrier.team===job.side){
    if(reason==='tackleMiss'){
     o.knightTacklesEscaped++;
     if(piece?.type==='K')o.keeperMissedTackleOnN++;
    }
    if(reason==='tackle')o.knightTacklesLost++;
    if(reason==='foul')o.knightFouled++;
   }
  }
  if(t===job.side&&phase!=='keeperReact')o.ms.push(ms);
  if(reason==='foul')o[t===job.side?'ownFouls':'drawn']++;
  if(phase==='keeperReact'&&s.pendingShot.scoringTeam===job.side){
   const q=s.pendingShot,p=q.penalty?'penalty':q.shooterType;
   const d=o.shots[p]??={n:0,xg:0,goals:0};d.n++;d.xg+=Math.abs(event(s,a).x);
   d.goals+=next.score[job.side]-s.score[job.side];
   if(q.disguised)o.masked++;
   if(q.penalty)o.penalty++;else if(p==='N')o.knightNonPenalty++;
  }
  s=next;
 }
 assert.equal(record.final,code(s));
 for(const p of s.sentOff)o[p.team===job.side?'red':'oppRed']++;
 for(const [key,p]of Object.entries(s.discipline))if(key.startsWith(job.side+'-'))o.yellow+=p.yellowCards;
}
for(const j of jobs){
 const record=rep?json('rep-challenge/'+j.id+'.json'):{base:json('reference/'+j.id+'.json'),challenger:json('challenger/'+j.id+'.json')};
 inspect(record.base,base);inspect(record.challenger,candidate);
}
assert.equal(summary.recordHash,code(digests));
for(const [obj,k] of [[base,'base'],[candidate,'candidate']]){
 const x=obj.ms.sort((a,b)=>a-b);delete obj.ms;
 obj.tailMs={p95:x[Math.floor(x.length*.95)],p99:x[Math.floor(x.length*.99)],max:x.at(-1)};
 assert.equal(sum(Object.values(obj.shots).map(q=>q.n)),summary.full[k].shots);
 assert(Math.abs(sum(Object.values(obj.shots).map(q=>q.xg))-summary.full[k].xf)<1e-9);
}
function slices(fn){
 return Object.fromEntries(Object.entries(Object.groupBy(pairs,fn)).map(([k,g])=>[k,{n:g.length,mean:mean(g.map(t=>t.delta)),gainFor:mean(g.map(t=>t.candidate.xf-t.base.xf)),concededChange:mean(g.map(t=>t.candidate.xa-t.base.xa))}]));
}
const formation=p=>p.side==='white'?[p.white,p.black]:[p.black,p.white];
const out={cost:times(),base,candidate,byColor:slices(p=>p.side),byStart:slices(p=>p.kickoff===p.side?'first':'second'),byFormation:slices(p=>formation(p).join('/')),byOwnFormation:slices(p=>formation(p)[0])};
save(prefix+'diagnostics.json',out);
console.log(JSON.stringify(out));
