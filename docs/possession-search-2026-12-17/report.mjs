// Independent trace reader. Use the installed engine directly and do not
// import the challenger, search helpers, or trajectory generator.
import * as game from '../../dist/engine.js';
import {applyAction,validateAction,checkIntegrity} from '../tactical-700-disagreements-2026-11-19/support/game.mjs';
import assert from 'node:assert/strict';
import {createHash}from'node:crypto';
import {readFileSync,writeFileSync}from'node:fs';
const file=p=>new URL(p,import.meta.url),read=p=>readFileSync(file(p),'utf8').replaceAll('\r\n','\n'),json=p=>JSON.parse(read(p));
const save=(p,x)=>writeFileSync(file(p),JSON.stringify(x,null,2)+'\n');
const hash=s=>createHash('sha256').update(s).digest('hex'),code=v=>hash(JSON.stringify(v));
const seed=s=>parseInt(hash('possession-17dec-v1/'+s).slice(0,8),16)||1;
const close=(a,b)=>assert(Math.abs(a-b)<1e-10);
const replicate=process.argv.includes('--replicate'),prefix=replicate?'rep-':'';
const pin=json(replicate?'rep-lock.json':'freeze.json');
assert.equal(pin.engineHash,hash(read('../../dist/engine.js')));
for(const [p,h]of Object.entries(pin.files))assert.equal(hash(read(p)),h,p);
if(!replicate)assert.deepEqual(pin.jobs,json('reference-lock.json').jobs);
const jobs=pin.jobs;
assert.equal(new Set(jobs.map(j=>j.seed)).size,jobs.length);
const checks={actions:0,keepers:0,masks:0,forfeits:0,settled:0,penalties:0};
const methods={},digests=[];
function replay(j,g,candidate){
 assert.deepEqual(g.job,j);
 const {side,kickoff,white,black,seed:gameSeed}=j,other=side==='white'?'black':'white';
 assert.equal(gameSeed,seed('match/'+j.id));
 let s=game.createGame({mode:'local',minutes:10,seed:gameSeed,foulsEnabled:true,kickoff,formations:{white,black}});
 const out={xf:0,xa:0,shots:0,against:0,knight:0,knightXG:0,nonPenaltyKnight:0,penFor:0,penAgainst:0,ms:0,decisions:0,over4s:0,actions:0,possessions:0,launches:0,goals:0,allowed:0};
 const live=i=>s.phase!=='finished'&&(i<120||s.phase==='keeperReact');
 for(const [i,[a,rng,h,x,n,ms,actor,phase,method]]of g.trace.entries()){
  assert(live(i));assert.equal(phase,s.phase);assert.equal(actor,game.currentTeam(s));
  assert(Number.isFinite(ms)&&ms>=0&&n>=0);
  if(method==='native')assert(n<=1400);
  if(!replicate&&actor!==side)assert.equal(method,'native');
  if(a.type!=='skip'||!game.canQuickRelease(s))validateAction(game,s,a);
  if(actor===side&&phase!=='keeperReact'){
   out.ms+=ms;out.decisions++;out.over4s+=+(ms>4000);
   if(method==='break')out.launches++;
   if(candidate)methods[method]=(methods[method]??0)+1;
  }
  if(s.attack===side)out.possessions++;
  let z=0;
  if(s.phase==='keeperReact'){
   const d=s.pendingShot;
   const pieces=a.type==='move'?s.pieces.map(p=>p.id===a.pieceId?{...p,x:a.x,y:a.y}:p):s.pieces;
   const opts=d.disguised?d.targetOptions:[d];
   assert.equal(opts.length,d.disguised?2:1);
   const prob=opts.reduce((p,k)=>p+game.shotModel({...s,pieces,pendingShot:{...d,...k,disguised:false,targetOptions:undefined}}).goalProbability,0)/opts.length;
   assert(prob>=0&&prob<=1);
   z=d.scoringTeam==='white'?prob:-prob;
   checks.keepers++;if(d.disguised)checks.masks++;if(d.penalty)checks.penalties++;
   if(i>=120)checks.settled++;
   if(d.scoringTeam===side){
    out.shots++;out.xf+=prob;
    if(d.penalty)out.penFor+=prob;
    if(d.shooterType==='N'){out.knight++;out.knightXG+=prob;if(!d.penalty)out.nonPenaltyKnight+=prob}
   }else {out.against++;out.xa+=prob;if(d.penalty)out.penAgainst+=prob}
  }
  close(x,z);
  const next=applyAction(game,s,a);checkIntegrity(game,next,s);assert.equal(next.randomState,rng);
  assert.equal(h,code({...next,log:[],randomState:1,lastAction:null}).slice(0,16));
  s=next;checks.actions++;out.actions++;
 }
 assert(!live(g.trace.length));assert.equal(code(s),g.final);
 if(s.phase==='finished'&&s.winner)checks.forfeits++;
 out.goals=s.score[side];out.allowed=s.score[other];
 out.gd=out.goals-out.allowed;out.net=out.xf-out.xa;out.noPenalty=out.net-out.penFor+out.penAgainst;
 close(out.xf,g.xg[0]);close(out.xa,g.xg[1]);assert.deepEqual([out.goals,out.allowed],g.goals);assert.deepEqual([out.shots,out.against],g.shots);
 return out;
}
const rr=jobs.map(j=>{
 const {base,challenger}=replicate?json('rep-challenge/'+j.id+'.json'):{base:json('reference/'+j.id+'.json'),challenger:json('challenger/'+j.id+'.json')};
 digests.push(code(base),code(challenger));
 const b=replay(j,base,false),c=replay(j,challenger,true);
 let first=null;
 for(const [i,t]of base.trace.entries()){
  if(t[2]!==challenger.trace[i]?.[2]){
   assert.equal(t[6],j.side);first=i;break;
  }
 }
 return {...j,first,base:b,candidate:c,delta:c.net-b.net,gd:c.gd-b.gd,noPenalty:c.noPenalty-b.noPenalty};
});
const sum=x=>x.reduce((a,b)=>a+b,0),avg=x=>sum(x)/x.length;
const total=(a,k)=>sum(a.map(r=>r[k]));
function interval(a,k){
 let z=seed('bootstrap-'+prefix+k);
 const groups=Object.values(Object.groupBy(a,q=>q.opponent)).map(gs=>gs.map(q=>q[k]));
 const o=new Float64Array(20000);
 for(let b=0;b<o.length;b++){
  let x=0;
  for(const g of groups)for(let j=0;j<g.length;j++){
   z=(Math.imul(1664525,z)+1013904223)>>>0;
   x+=g[Math.floor(z*g.length/4294967296)];
  }
  o[b]=x/a.length;
 }
 o.sort();
 const x=a.map(v=>v[k]),mu=avg(x);
 return {mean:mu,ci:[o[499],o[19499]],better:x.filter(v=>v>1e-10).length,worse:x.filter(v=>v< -1e-10).length,
  tied:x.filter(v=>Math.abs(v)<=1e-10).length,omitOne:[(sum(x)-Math.max(...x))/(x.length-1),(sum(x)-Math.min(...x))/(x.length-1)]};
}
function describe(a){
 const side=k=>{
  const v=a.map(t=>t[k]),s=Object.fromEntries(Object.keys(v[0]).map(q=>[q,total(v,q)]));
  return {...s,win:v.filter(t=>t.gd>0).length,draw:v.filter(t=>t.gd===0).length,loss:v.filter(t=>t.gd<0).length,meanXG:s.net/v.length,timePerDecision:s.ms/s.decisions};
 };
 const base=side('base'),candidate=side('candidate');
 return {n:a.length,changed:a.filter(t=>t.first!==null).length,delta:interval(a,'delta'),goals:interval(a,'gd'),noPenalty:interval(a,'noPenalty'),
  base,candidate,matchTimeRatio:candidate.ms/base.ms,decisionRatio:candidate.timePerDecision/base.timePerDecision};
}
const slice=f=>Object.fromEntries(Object.entries(Object.groupBy(rr,f)).map(([k,g])=>[k,describe(g)]));
const full=describe(rr),opponents=slice(t=>t.opponent),kickoff=slice(t=>t.kickoff===t.side?'first':'second');
let timing=null;
if(!replicate){
 const timed=jobs.flatMap(j=>{const t=json('timing/'+j.id+'.json');assert.deepEqual(t.job,j);return t.times});
 function times(x){
  const avgTime=(label,k)=>avg(x.map(t=>t[label][k]));
  const a=avgTime('native','elapsed'),b=avgTime('challenge','elapsed');
  return {n:x.length,native:a,challenge:b,ratio:b/a,cpuRatio:avgTime('challenge','cpu')/avgTime('native','cpu')};
 }
 timing={overall:times(timed),byPhase:Object.fromEntries(Object.entries(Object.groupBy(timed,v=>v.field)).map(([k,g])=>[k,times(g)]))};
}
const gate={size:full.delta.mean>=.03,positiveLower:full.delta.ci[0]>0,perOpponent:Object.values(opponents).every(v=>v.delta.mean>0),
 cost:(timing?.overall.ratio??full.matchTimeRatio)<=1.05};
const summary={engineHash:pin.engineHash,recordHash:code(digests),reportHash:hash(read('report.mjs')),checks,gate,methods,full,opponents,kickoff,timing};
save(prefix+'results.json',summary);save(prefix+'pairs.json',rr);
console.log(JSON.stringify({checks,gate,primary:full.delta,opponents:Object.fromEntries(Object.entries(opponents).map(([k,g])=>[k,g.delta])),timing}));
