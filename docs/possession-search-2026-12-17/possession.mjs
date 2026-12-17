// Search an entire conditional possession. The first pass can go to space,
// a teammate or the keeper. A planned continuation only executes if the
// predicted public state is observed again.
import {r,stock,json} from './arena.mjs';
import {move,end,carrier,dep,opp,close,apply,project,materialize,queueKey,memorize,routes,basic,bestShot} from './plays.mjs';
import {runs,board,laneValue,threatSpot,deliveries,key} from './runs.mjs';
import {features,predict} from './features.mjs';
const model=json('model.json');
const bounded=(x,a,b)=>Math.max(a,Math.min(b,x));
function settle(v,seq){
 const t=materialize(v,seq);
 if(t?.phase==='attackMove')return apply(t,end);
 return t;
}
function launch(s,p){
 // The carrier may be challenged before they can shoot. A clean knight
 // challenge wins only 45% with fouls on. In the box a foul gives a penalty.
 const shot=r.tacticalShots(s,p.team,true),risk=r.tacticalTackleRisk(s,p);
 return risk?.45*shot+.1*r.FOUL_RULE.penaltyGoal-.045:shot;
}
// Look through the defense to the next legal delivery. The reply index
// varies the defender's first choice. Avoid leaking opponent controller seeds.
function reply(v,q,choice){
 let d=settle(v,q.actions),work=0;
 if(!d||d.phase!=='defendMove'||d.attack!==v.attack)return {value:-.12,work};
 for(let n=0;n<2&&d.phase==='defendMove';n++){
  const picks=r.rankedTacticalActions(d,3,false);
  work+=picks.length;
  const a=picks[n?0:Math.min(choice,picks.length-1)]?.action??end;
  d=apply(d,a,.17);
  if(d.attack!==v.attack)return {value:-.12,work};
 }
 if(d.phase!=='kick')return {value:0,work};
 let value=r.tacticalShots(d,v.attack,true);
 const p=carrier(d),occ=board(d);
 for(const knight of d.pieces)if(knight.type==='N'&&knight.team===d.attack){
  for(const {acc,catchAt,goals}of deliveries(d,p,occ,knight)){
   const k=r.legalKicks(d).find(k=>k.x===catchAt.x&&k.y===catchAt.y&&!k.offside&&!k.goal);
   if(!k)continue;
   let t=apply(d,{type:'kick',x:k.x,y:k.y},0);
   if(t.restart||t.attack!==d.attack||t.phase!=='attackMove')continue;
   if(!t.ball.carrierId){
    const can=r.legalMoves(t,knight.id).find(m=>key(m)===key(k));
    if(!can)continue;
    t=apply(t,move(knight,k));
   }
   if(t.ball.carrierId!==knight.id||t.restart)continue;
   const legal=r.legalMoves(t,knight.id);work++;
   for(const {g}of goals){
    const stay=key(g)===key(catchAt);
    if(!stay&&!legal.some(m=>key(m)===key(g)))continue;
    const u=stay?t:apply(t,move(knight,g));
    if(u.ball.carrierId!==knight.id||u.restart)continue;
    value=Math.max(value,acc*launch(u,carrier(u))-(1-acc)*.10);
    work++;
   }
  }
 }
 return {value,work};
}
function attack(s,i,cfg){
 const team=s.attack,att=s.phase==='attackMove';
 if(att&&s.restart){
  if(s.positionBudget.normalUsed)return null;
  const m=runs(s,team)[0];
  return m&&m.increase>.2?{seq:[m.a],n:16,label:'stage'}:null;
 }
 if(att&&s.positionBudget.dribbleUsed)return null;
 const shot=att?{p:0}:bestShot(s);
 if(shot.a&&(shot.p>=.35||i>=116||s.restart?.type==='penalty'))return {seq:[shot.a],n:1,label:'shot'};
 const {out,work}=routes(s,{keep:.8});
 const list=[];let n=work;
 function add(q,run=null){
  const t=run?.t??q.t,p=q.p;
  const risk=run?r.tacticalTackleRisk(t,carrier(t)):q.risk;
  const finish=p.type==='N'&&threatSpot(team,p)&&q.shot>.06;
  if(risk&&!finish)return;
  if(p.type==='N'&&q.box&&!finish)return;
  if(t.pieces.some(u=>u.team===team&&p.id!==u.id&&r.inOwnBox(opp(team),u.x,u.y)&&dep(team,u)<dep(team,p))&&r.offsideInfo(t,team).boxAttackerIds?.length)return;
  const occ=board(t),vec=features(t,p,q.shot,occ);
  const lane=vec[0]+.28*vec[1];
  const learned=bounded(predict(model,vec),-.05,.35);
  let score;
  if(finish)score=q.prob*(risk?.45*q.shot+.038:q.shot*.9);
  else{
   score=.57*basic(q)+.155*lane+cfg.fit*learned;
   if(run)score+=.021*bounded(run.increase,-2,3)+.002*run.after;
   if(p.type==='N')score-=.03;
   if(t.paceControl?.carrierId===p.id&&t.paceControl.dribbleRounds>=3)score-=.045;
   if(dep(team,p)>8)score-=.005*(dep(team,p)-8);
   if(t.ballProgress?.rounds>=2&&dep(team,p)>8)score-=.05;
   score-=.075*(1-q.prob);
  }
  n++;
  list.push({actions:run?[...q.actions,run.a]:q.actions,p,score,lane,finish,prob:q.prob});
 }
 for(const q of out){
  add(q);
  if(!q.t.positionBudget.normalUsed&&q.t.phase==='attackMove'&&!q.box)for(const run of runs(q.t,team))add(q,run);
 }
 list.sort((a,b)=>b.score-a.score);
 // Expand promising setup lines against two different responses. Back up
 // their actual reachable finishing value with a penalty for disagreement.
 let best=list[0],bestScore=-Infinity;
 if(best&&!best.finish&&i<112&&best.lane>.01){
  const expanded=new Set();
  for(const q of list){
   if(expanded.size>=cfg.width||q.score<list[0].score-.18)break;
   const tag=key(q.p)+'-'+q.p.id+'-'+q.actions.at(-1)?.pieceId+'-'+q.lane;
   if(expanded.has(tag))continue;
   expanded.add(tag);
   const a=reply(s,q,0),b=reply(s,q,1);
   n+=a.work+b.work;
   const adjusted=q.score-.119*q.lane+q.prob*(.42*Math.min(a.value,b.value)+.15*a.value+.08*b.value);
   if(adjusted>bestScore){bestScore=adjusted;best=q}
  }
 }else if(best)bestScore=best.score;
 if(shot.a&&shot.p>=(i>=106?.035:.08)&&shot.p>=(best?.finish?bestScore:Math.min(.17,bestScore)))return {seq:[shot.a],n,label:'shot'};
 if(!best)return null;
 if(!best.actions.length&&!att)return null;
 const t=materialize(s,best.actions);
 if(!t||t.ball.carrierId!==best.p.id)return null;
 const seq=best.actions.slice();
 if(t.phase==='attackMove'&&(best.finish||best.lane>.01||t.positionBudget.normalUsed||t.positionBudget.dribbleUsed))seq.push(end);
 if(!seq.length)return null;
 return {seq,n,label:best.finish?'break':best.lane?'supply':'build'};
}
function defend(s,cfg){
 if(!s.ball.carrierId||s.positionBudget.normalUsed)return null;
 const p=carrier(s),team=r.currentTeam(s);
 if(!s.restart&&r.tacticalTackleRisk(s,p))return null;
 if(r.tacticalShots(s,p.team,true)>.038)return null;
 const m=runs(s,team)[0];
 return m&&m.increase>cfg.threshold?m.a:null;
}
export function controller({fit=.45,width=5,threshold=.75,native='fast'}={}){
 let queue=[];
 return (s,i,u)=>{
  if(queue.length&&queue[0].key===queueKey(s))return {action:queue.shift().action,stats:{method:'continue',nodes:0}};
  queue=[];
  if(['kickoff','kick','keeperRelease','attackMove'].includes(s.phase)){
   const plan=attack(s,i,{fit,width});
   if(plan){
    queue=memorize(s,plan.seq);
    return {action:queue.shift().action,stats:{method:plan.label,nodes:plan.n}};
   }
  }
  if(s.phase==='defendMove'){
   const a=defend(s,{threshold});if(a)return {action:a,stats:{nodes:16,method:'counter'}};
  }
  return stock(s,i,u,native);
 };
}
export const make=(_,native)=>controller({native});
