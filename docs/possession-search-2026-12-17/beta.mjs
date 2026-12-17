import {r,stock} from './arena.mjs';
import {routes,basic,carrier,dep,bestShot,queueKey,memorize,materialize,end,opp,apply,move} from './plays.mjs';
import {board,laneValue,runs,readiness,threatSpot} from './runs.mjs';
export function order(s,opts={}){
 const {out,work}=routes(s,{keep:.8});
 let best=null,count=work;
 const team=s.attack;
 function examine(q,run=null){
  const t=run?.t??q.t,p=q.p;
  const risk=run?r.tacticalTackleRisk(t,carrier(t)):q.risk;
  const finish=p.type==='N'&&threatSpot(team,p)&&q.shot>.06;
  if(risk&&!finish)return;
  const occ=board(t),lane=laneValue(t,p,occ);
  let score=basic(q);
  if(finish)score=q.shot*(risk?.43:.83)+(risk?.038:.04);
  else {
   score=score*.6+lane*.19;
   if(run)score+=.025*Math.min(3,Math.max(-2,run.increase))+.003*run.after;
   if(p.type==='N')score-=.025;
   if(q.t.paceControl?.dribbleRounds>=3&&q.t.paceControl?.carrierId===p.id)score-=.015;
   if(dep(team,p)>8)score-=(dep(team,p)-8)*.002;
  }
  score-=.015*(1-q.prob);
  count++;
  if(!best||score>best.score)best={...q,score,lane,finish,actions:run?[...q.actions,run.a]:q.actions};
 }
 for(const q of out){
  examine(q);
  if(!q.t.positionBudget.normalUsed&&q.t.phase==='attackMove'&&!q.box)for(const run of runs(q.t,team))examine(q,run);
 }
 return {best,work:count};
}
export function choose(s,i){
 const att=s.phase==='attackMove';
 if(att&&s.restart){
  if(s.positionBudget.normalUsed)return null;
  const m=runs(s,s.attack)[0];
  return m&&m.increase>.1?{actions:[m.a],work:16,type:'stage'}:null;
 }
 if(att&&s.positionBudget.dribbleUsed)return null;
 const shot=att?{p:0}:bestShot(s);
 if(shot.a&&(shot.p>=.19||i>=116||s.restart?.type==='penalty'))return {actions:[shot.a],work:1,type:'shot'};
 const {best,work}=order(s);
 if(shot.a&&shot.p>=(i>=110?.018:.063)&&shot.p>=Math.min(.18,(best?.score??0)*1.07))return {actions:[shot.a],work,type:'shot'};
 if(!best?.actions.length)return null;
 const t=materialize(s,best.actions);
 if(!t||t.ball.carrierId!==best.p.id)return null;
 return {actions:best.actions,work,type:best.finish?'break':best.lane?'supply':'build'};
}
export function defend(s){
 if(!s.ball.carrierId||s.positionBudget.normalUsed)return null;
 const p=carrier(s),team=r.currentTeam(s);
 if(!s.restart&&r.tacticalTackleRisk(s,p))return null;
 if(r.tacticalShots(s,p.team,true)>.038)return null;
 const m=runs(s,team)[0];
 return m&&m.increase>.35?m.a:null;
}
export function make(mode='beta',native='fast'){
 let queue=[];
 return (s,i,u)=>{
  if(queue.length&&queue[0].key===queueKey(s))return {action:queue.shift().action,stats:{method:'continue',nodes:0}};
  queue=[];
  if(['kickoff','kick','keeperRelease','attackMove'].includes(s.phase)){
   const a=choose(s,i);
   if(a){
    queue=memorize(s,a.actions);
    return {action:queue.shift().action,stats:{method:a.type,nodes:a.work}};
   }
  }
  if(s.phase==='defendMove'){
   const a=defend(s);if(a)return {action:a,stats:{nodes:16,method:'counter'}};
  }
  return stock(s,i,u,native);
 };
}
