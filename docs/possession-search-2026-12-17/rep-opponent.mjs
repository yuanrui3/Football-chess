import {r,view,start,event,code,stock,seed,draw,live,clock,json}from'./arena.mjs';
import {carrier,move,project} from './plays.mjs';
import {laneValue,board} from './runs.mjs';
const cfg=json('final.json'),{make}=await import('./'+cfg.planner+'.mjs');
const controller=()=>make(cfg.planner,cfg.native);
function deny(s){
 if(s.phase!=='defendMove'||s.positionBudget.normalUsed||!s.ball.carrierId||s.restart)return null;
 const p=carrier(s),team=r.currentTeam(s);
 if(r.tacticalTackleRisk(s,p))return null;
 const value=t=>laneValue(t,carrier(t),board(t));
 const before=value(s);
 if(before<.01)return null;
 const prob=r.tacticalShots(s,p.team,true);
 let lowest=before+prob*4,action=null,work=0;
 for(const q of s.pieces)if(q.team===team)for(const m of r.legalMoves(s,q.id)){
  if(m.type==='tackle')continue;
  const t=project(s,q,m);work++;
  const now=value(t);
  if(now>=before-.01)continue;
  const score=now+r.tacticalShots(t,p.team,true)*4;
  if(score<lowest-1e-8){lowest=score;action=move(q,m)}
 }
 return action?{action,stats:{method:'deny',nodes:work}}:null;
}
function test(j,cand){
 const focal=controller(),enemy=controller();
 let s=start(j);const xg=[0,0],shots=[0,0],trace=[];
 for(let i=0;live(s,i);i++){
  const t=r.currentTeam(s),own=t===j.side,u=draw(j,i,t),v=view(s),tic=performance.now();
  let res;
  if(s.phase==='keeperReact')res=stock(v,i,u);
  else if(own)res=cand?focal(v,i,u):stock(v,i,u);
  else if(j.opponent==='fixed')res=stock(v,i,u,'fixed');
  else if(j.opponent==='wide')res=r.analyzeTacticalAction(v,{maxDepth:8,nodeLimit:350,selectionSeed:u,modelWeights:null,matchContext:clock(i),searchWidths:{root:15,position:5,kick:4,bonus:2}});
  else res=deny(v)||enemy(v,i,u);
  const ms=performance.now()-tic;
  const {action:a,stats}=res,q=event(s,a);
  if(s.phase==='keeperReact'){
   const k=s.pendingShot.scoringTeam===j.side?0:1;shots[k]++;xg[k]+=Math.abs(q.x);
  }
  trace.push([a,q.t.randomState,code(view(q.t)).slice(0,16),q.x||0,stats.nodes,ms,t,s.phase,stats.method||'native']);
  s=q.t;
 }
 return {job:j,trace,final:code(s),xg,shots,goals:[s.score[j.side],s.score[j.side==='white'?'black':'white']],winner:s.winner};
}
export function runPair(j){
 const first=seed('order/'+j.id)%2===0;
 const a=test(j,first),b=test(j,!first);
 return {candidateFirst:first,base:first?b:a,challenger:first?a:b};
}
