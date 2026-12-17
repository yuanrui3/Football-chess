import {r,stock} from './arena.mjs';
import {routes,basic,carrier,dep,bestShot,queueKey,memorize,apply,materialize,end} from './plays.mjs';
export function choosePlan(s,i,force=false){
 const att=s.phase==='attackMove';
 if(att&&(s.restart||s.positionBudget.dribbleUsed||s.ball.carrierId&&carrier(s)?.type==='K'))return null;
 const shot=att?{p:0}:bestShot(s);
 if(shot.a&&(shot.p>=.18||i>=118||s.restart?.type==='penalty'))return {actions:[shot.a],work:1,type:'finish'};
 const {out,work}=routes(s);
 for(const q of out)q.score=basic(q);
 out.sort((a,b)=>b.score-a.score);
 const best=out[0];
 if(shot.a&&shot.p>=Math.max(.045,(best?.score??0)*.91))return {actions:[shot.a],work,type:'finish'};
 if(!best?.actions.length||best.risk&&!force)return null;
 if(att&&!force&&best.shot<.06&&(!s.ball.carrierId||!r.tacticalTackleRisk(s,carrier(s))))return null;
 const u=materialize(s,best.actions);
 if(!u||u.ball.carrierId!==best.p.id)return null;
 return {actions:best.actions,work,type:'attack'};
}
export function make(mode='basic',native='fast'){
 let queue=[];
 return (s,i,u)=>{
  if(queue.length&&queue[0].key===queueKey(s))return {action:queue.shift().action,stats:{method:'continue',nodes:0}};
  queue=[];
  if(['kickoff','kick','keeperRelease','attackMove'].includes(s.phase)){
   const a=choosePlan(s,i);
   if(a){
    queue=memorize(s,a.actions);const action=queue.shift().action;
    return {action,stats:{method:a.type,nodes:a.work}};
   }
  }
  return stock(s,i,u,native);
 };
}
