// Conditional possession routes. Only visible state, no live random draws.
import {r,view} from './arena.mjs';
export const carrier=s=>s.pieces.find(p=>p.id===s.ball.carrierId);
export const dep=(t,p)=>t==='white'?p.y:16-p.y;
export const opp=t=>t==='white'?'black':'white';
export const close=(p,q)=>Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y));
export const move=(p,m,f=false)=>({type:'move',pieceId:p.id,x:m.x,y:m.y,freePawn:f});
export const end={type:'skip'};
export const kick=k=>({type:'kick',x:k.x,y:k.y,...(k.disguise?{disguise:true}:{})});
export const right=(s,team)=>s.attack===team&&s.phase==='attackMove'&&!s.restart;
export function apply(s,a,roll=.17){
 if(a.type==='kick')return r.applyKick(s,a.x,a.y,{roll,disguise:a.disguise});
 if(a.type==='move')return r.applyMove(s,a.pieceId,a.x,a.y,{roll,freePawn:a.freePawn});
 return r.skipMove(s);
}
export function bestShot(s){
 const shots=r.legalKicks(s).filter(k=>k.goal===s.attack&&!k.offside);
 let best={p:0};
 const pair=r.disguisedShotTargets(s);
 if(pair.length===2)shots.push({...pair[0],disguise:true});
 for(const k of shots){
  const a=kick(k),d=apply(s,a);
  if(d.phase!=='keeperReact')continue;
  const keeper=d.pieces.find(p=>p.team!==s.attack&&p.type==='K');
  let p=r.shotChance(d);
  if(keeper)for(const m of r.legalMoves(d,keeper.id))p=Math.min(p,r.shotChance(d,undefined,undefined,m));
  if(p>best.p)best={p,a};
 }
 return best;
}
export function project(s,p,m){
 const v={...p,x:m.x,y:m.y};
 const ball=s.ball.carrierId===p.id?{...s.ball,x:m.x,y:m.y}:s.ball;
 return {...s,ball,pieces:s.pieces.map(t=>t===p?v:t)};
}
// Generate conditional accurate landings, then all legal collections and carries.
// Every retained route is a sequence of engine actions. No roll from a real game.
export function routes(s,{keep=.8,allowReset=true,offball=false,shots=true}={}){
 const team=s.attack,out=[],seen=new Map();
 let work=0;
 function add(t,actions,prob){
  const p=carrier(t);if(!p||p.team!==team||t.restart||t.attack!==team)return;
  if(t.phase!=='attackMove'&&t.phase!=='defendMove')return;
  const key=p.id+'/'+p.x+'/'+p.y+'/'+(actions.some(a=>a.pieceId&&a.pieceId!==p.id)?actions.map(a=>a.pieceId+':'+a.x+','+a.y).join('|'):'');
  const old=seen.get(key);
  if(old&&old.prob>=prob&&old.actions.length<=actions.length)return;
  const v=r.tacticalTackleRisk(t,p);
  const shot=shots&&dep(team,p)<=11?r.tacticalShots(t,team,true):0;
  const plan={t,actions,p,prob,shot,risk:v,box:r.inOwnBox(opp(team),p.x,p.y)};
  if(!old||old.prob<prob||old.prob===prob&&old.actions.length>actions.length)seen.set(key,plan);
  work++;
 }
 function carry(t,actions,prob){
  const p=carrier(t);
  if(!p||p.team!==team||p.type==='K'||!right(t,team))return;
  add(t,actions,prob);
  for(const m of r.legalMoves(t,p.id)){
   const a=move(p,m);
   if(t.paceControl?.carrierId===p.id&&t.paceControl.dribbleRounds>=4)continue;
   const u=project(t,p,m);
   u.positionBudget={...t.positionBudget,dribbleUsed:true};
   add(u,[...actions,a],prob);
  }
 }
 function collect(t,actions,prob,reset){
  if(!right(t,team))return;
  if(t.ball.carrierId){carry(t,actions,prob);return}
  const denied=r.offsideFlaggedIds(t);
  for(const q of t.pieces){
   if(q.team!==team||denied.includes(q.id)||close(q,t.ball)>10)continue;
   const f=q.type==='P'||q.type==='K';
   const m=r.legalMoves(t,q.id,{freePawn:f&&!t.positionBudget.pawnUsed}).find(m=>m.x===t.ball.x&&m.y===t.ball.y);
   if(!m)continue;
   const a=move(q,m,!!m.freePawn),u=apply(t,a);
   if(u.phase==='keeperRelease'&&reset&&u.attack===team)passes(u,[...actions,a],prob,false);
   else carry(u,[...actions,a],prob);
  }
 }
 function passes(u,prefix,prob,reset){
  for(const k of r.legalKicks(u)){
   if(k.offside||k.goal||k.accuracy*prob<keep||k.receiverId&&u.pieces.find(p=>p.id===k.receiverId)?.team!==team)continue;
   const a=kick(k),t=apply(u,a,0);work++;
   if(t.attack!==team||t.restart||t.ball.x!==a.x||t.ball.y!==a.y)continue;
   if(t.phase==='keeperRelease'){
    if(reset)passes(t,[...prefix,a],prob*k.accuracy,false);
   }else collect(t,[...prefix,a],prob*k.accuracy,reset);
  }
 }
 if(s.phase==='attackMove')collect(s,[],1,allowReset);
 else passes(s,[],1,allowReset);
 for(const q of seen.values())out.push(q);
 return {out,work};
}
export function basic(q){
 const {p,risk,shot,box,prob}=q,z=dep(p.team,p),x=Math.abs(p.x-6.5);
 const position=.019+.0029*(12-Math.min(z,16))+.002*(6-x)+(p.type==='Q'?.022:p.type==='N'?-.008:p.type==='P'?-.003:.006);
 const threat=shot*.73+.012;
 const safe=Math.max(position+.24*shot,threat);
 const contested=box?Math.min(shot+.022,.08)-.045:Math.min(shot,.12)*.1-.049;
 return prob*(risk?risk<.5?.45*safe+.55*contested:contested:safe)-(1-prob)*.08-.0012*q.actions.length;
}
export function routeKey(q){return q.p.id+':'+q.p.x+':'+q.p.y}
export function materialize(s,actions){
 let v=s;
 for(const a of actions){if(v.attack!==s.attack||v.restart&&v!==s)return null;v=apply(v,a,0)}
 return v.attack===s.attack&&!v.restart?v:null;
}
export function queueKey(s){
 return JSON.stringify([s.phase,s.attack,s.turn,s.ball.x,s.ball.y,s.ball.carrierId,s.positionBudget,s.pieces.map(p=>[p.id,p.x,p.y])]);
}
export function memorize(s,actions){
 const queue=[];
 let v=s;
 for(const a of actions){
  queue.push({key:queueKey(v),action:a});
  v=apply(v,a,0);
  if(v.attack!==s.attack||v.restart)break;
 }
 return queue;
}
