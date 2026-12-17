import {r} from './arena.mjs';
import {board,deliveries,readiness,threatSpot,passLength,key,jumpsTo} from './runs.mjs';
import {carrier,dep,opp,close} from './plays.mjs';
export const names=['lane','multiple','central','distinctReceivers','shortPass','direct','runner1','runner2','nearby','jump1','jump2','queen','knight','pawn','bishop','ballDepth','center','threat','pressure','back','forward','line','penaltyArea','race','keeperX','stall','moveBudget'];
// This score is from the attacker's perspective just before defense. All
// features are board geometry or public match trackers, never future moves.
export function features(s,p,shot,occ=board(s)){
 const t=p.team,z=dep(t,p),knights=s.pieces.filter(n=>n.team===t&&n.type==='N'&&n.id!==p.id);
 let best=0,next=0,central=0,direct=0,fast=0,reach=0,near=0,count=0;
 const ready=[],steps=[];
 for(const n of knights){
  ready.push(Math.max(0,readiness(s,n,occ))/8);
  steps.push(Math.max(0,Math.min(1,(10-dep(t,n))/6)));
  if(dep(t,n)<=5){
   near++;
   const options=deliveries(s,p,occ,n);
   if(options.length)reach++;
   for(const {acc,d,catchAt,goals}of options){
    count++;
    for(const {q,g}of goals){
     if(q===1)central=Math.max(central,acc);
     if(catchAt===n)direct=Math.max(direct,acc*q);
     fast=Math.max(fast,q*Math.max(0,1-d/13));
     const v=acc*q;
     next=Math.max(next,Math.min(best,v));best=Math.max(best,v);
    }
   }
  }
 }
 ready.sort((a,b)=>b-a);steps.sort((a,b)=>b-a);
 let pressure=0,back=0,forward=0,line=0,keeper=0,opNear=0;
 for(const q of s.pieces){
  if(q.team!==t){
   if(q.type==='K')keeper=Math.abs(q.x-6.5);
   if(close(p,q)<=3)pressure++;
   if(dep(t,q)<=3)line++;
   if(q.type==='N'&&dep(q.team,q)<=5)opNear++;
  }else if(q.id!==p.id&&passLength(occ,p,q)){
    if(q.type==='K')back++;
    else if(dep(t,q)<=z)forward++;
  }
 }
 return [best,.5*next+.25*Math.min(2,Math.max(0,count-1)),central,reach/2,fast,direct,ready[0]||0,ready[1]||0,near/2,steps[0]||0,steps[1]||0,+(p.type==='Q'),+(p.type==='N'),+(p.type==='P'),+(p.type==='B'),(8-z)/8,1-Math.abs(p.x-6.5)/6.5,Math.min(1,shot/.18),Math.min(1,pressure/5),back,Math.min(1,forward/3),line/6,+(z<3),opNear/2,keeper/6.5,z>8?(s.ballProgress?.rounds??0)/3:0,(s.paceControl?.carrierId===p.id?s.paceControl.dribbleRounds:0)/4];
}
export const dot=(w,x)=>w.reduce((a,v,i)=>a+v*(i?x[i-1]:1),0);
export const predict=(model,x)=>dot(model.w,x);
