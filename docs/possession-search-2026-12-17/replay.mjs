// Build a portable, offline step-through from an actual evaluation trace.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {file,read,r,start,code,view,json,event} from './arena.mjs';
const g=json('challenger/test-tactical-adww.json'),frames=[];
const commentary=[
 ['Recycle possession','The queen at g12 sends the ball backwards. White can still move the goalkeeper and bring the ball back out.'],
 ['Collect with the keeper','The keeper collects on g4. Under the back-pass rule the keeper has to release the ball immediately.'],
 ['Return the pass','The queen receives on g12. White still has a dribble and a normal move to change the shape of the attack.'],
 ['Create the passing lane','The queen carries diagonally to e10. The e-file now gives her a clear path to a square that is still empty.'],
 ['Move the receiver first','The knight jumps from f12 to e14 without the ball. From e14 one more jump can put the knight in shooting range.'],
 ['Wait for the defense','White ends its positioning turn. This is where the first plan ends. Black can still interrupt the attack.'],
 ['The queen shifts away','Black moves the queen from g15 to c15. The e-file stays open.'],
 ['The pawn retreats','Black uses its free pawn move. White will reassess the pass from the resulting board.'],
 ['Deliver to the knight','The queen passes up the e-file to e14. The receiver is onside and the engine gives the pass 100% accuracy.'],
 ['Carry into the box','The knight dribbles to f16. A jump can reach the goal, but the keeper gets a chance to tackle before the shot.'],
 ['Expose the risk','White ends its turn. A clean challenge would end this attack. A foul here could give White a penalty.'],
 ['Evade a challenge','The black keeper challenges. The knight keeps the ball in this game. This is a random outcome, so the route can fail on another seed.'],
 ['Recover toward goal','The keeper moves back from f15 to g16. White now has the kick.'],
 ['Take the shot','The knight targets the g-file. The keeper still gets a reaction before the engine draws the shot outcome.'],
 ['A good chance, saved','The keeper steps to g17 and parries the ball to i16. The chance was worth 0.492 xG after the reaction. This shot added zero actual goals.']
];
let s=start(g.job);
const pos=v=>[v.x,v.y];
for(const [i,[a,rng,h,x,,,side,phase,method]]of g.trace.entries()){
 const {t}=event(s,a);
 assert.equal(rng,t.randomState);assert.equal(h,code(view(t)).slice(0,16));
 if(i>=14&&i<=28){
  const from=a.type==='move'?s.pieces.find(p=>p.id===a.pieceId):s.ball;
  frames.push({num:i+1,side,title:commentary[i-14][0],note:commentary[i-14][1],
   from:pos(from),to:a.type==='skip'?null:pos(a),type:a.type,ball:t.pendingShot?null:pos(t.ball),
   pieces:t.pieces.map(p=>[p.team[0],p.type,p.x,p.y]),method});
  if(i===28){assert.equal(t.lastAction.type,'save');assert.equal(x.toFixed(3),'0.492')}
 }
 s=t;
}
assert.equal(g.final,code(s));
assert.equal(frames.length,15);
writeFileSync(file('replay.html'),read('replay-template.html').replace('/*FRAMES*/[]',JSON.stringify(frames)));
