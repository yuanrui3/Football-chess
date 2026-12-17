// Work backward from legal knight shots to all pass intersections one or
// two jumps away. Depth 0 is the opposing goal line, for either team.
import {r} from './arena.mjs';
import {move,carrier,dep,close,project,opp} from './plays.mjs';
const jumps=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
export const key=p=>p.y*14+p.x;
export const inPitch=(x,y)=>x>=0&&x<14&&y>=0&&y<17;
export const jumpsTo=Array.from({length:14*17},(_,i)=>{
 const x=i%14,y=Math.floor(i/14);
 return jumps.map(([a,b])=>({x:x+a,y:y+b})).filter(p=>inPitch(p.x,p.y)&&!r.isGoalMouth(p.x,p.y));
});
export const board=s=>{const occ=new Array(238);for(const p of s.pieces)occ[key(p)]=p;return occ};
export function passLength(occ,p,q){
 const dx=q.x-p.x,dy=q.y-p.y,d=Math.max(Math.abs(dx),Math.abs(dy));
 if(!d)return 0;
 if(p.type==='N')return Math.abs(dx*dy)===2?2:0;
 if(dx*dy===0){if(p.type==='B')return 0}
 else if(Math.abs(dx)!==Math.abs(dy)||p.type==='R'||p.type==='P')return 0;
 const step=Math.sign(dx)+14*Math.sign(dy);
 for(let i=1,k=key(p)+step;i<d;i++,k+=step)if(occ[k])return 0;
 return d;
}
export const threatSpot=(team,p)=>dep(team,p)===1&&p.x>=4&&p.x<=9;
export function deliveries(s,p,occ,knight){
 const t=p.team;
 if(knight.id===p.id||dep(t,knight)>5)return [];
 const deliveries=[];
 const second=s.pieces.filter(q=>q.team!==t).map(q=>dep(t,q)).sort((a,b)=>a-b)[1]??17;
 if(dep(t,knight)<Math.min(dep(t,p),second,8))return [];
 for(const catchAt of [knight,...jumpsTo[key(knight)]]){
  if(catchAt!==knight&&occ[key(catchAt)])continue;
  const d=passLength(occ,p,catchAt);
  if(!d)continue;
  const acc=r.passAccuracy(d);
  const goals=[];
  for(const g of [catchAt,...jumpsTo[key(catchAt)]]){
   if(!threatSpot(t,g)||g!==catchAt&&occ[key(g)]&&occ[key(g)]!==knight)continue;
   const quality=[.52,.76,1,1,.76,.52][g.x-4];
   goals.push({q:quality,g});
  }
  if(goals.length)deliveries.push({knight,catchAt,d,acc,goals});
 }
 return deliveries;
}
export function laneValue(s,p,occ){
 let top=0,next=0;
 for(const n of s.pieces)if(n.team===p.team&&n.type==='N'&&n.id!==p.id&&dep(p.team,n)<=5){
  for(const {acc,goals} of deliveries(s,p,occ,n)){
   const v=acc*(Math.max(...goals.map(g=>g.q))+.12*(goals.length-1));
   next=Math.max(next,Math.min(top,v));top=Math.max(top,v);
  }
 }
 return top+.28*next;
}
export function readiness(s,n,occ){
 const z=dep(n.team,n),x=Math.abs(n.x-6.5);
 if(z<3)return -4;
 let score=Math.min(8,10-z)*.75-Math.max(0,x-2)*.33;
 if(z<=5){
  let opts=0;
  for(const q of jumpsTo[key(n)])if(!occ[key(q)]&&dep(n.team,q)<=3){
   if(threatSpot(n.team,q))opts+=1.5;
   for(const g of jumpsTo[key(q)])if(threatSpot(n.team,g)&&!occ[key(g)])opts+=.5;
  }
  score+=Math.min(3,opts);
 }
 return score;
}
export function runs(s,team){
 const moves=[],occ=board(s);
 for(const n of s.pieces)if(n.team===team&&n.type==='N'&&n.id!==s.ball.carrierId&&n.id!==s.restart?.takerId){
  const before=readiness(s,n,occ);
  const available=r.legalMoves(s,n.id).filter(m=>m.type!=='tackle'&&dep(team,m)>=3);
  for(const m of available){
   const t=project(s,n,m),after=readiness(t,{...n,x:m.x,y:m.y},board(t));
   moves.push({t,a:move(n,m),increase:after-before,after,before});
  }
 }
 return moves.sort((a,b)=>b.increase-a.increase||b.after-a.after);
}
