
import {context,r} from './research/arena.mjs';
import {controller,queue,restore} from './research/possession.mjs';
const normal=self.onmessage;
self.onmessage=e=>{
 const {requestId,state,difficulty,selectionSeed,matchContext,plan}=e.data;
 if(difficulty!=='possession')return normal(e);
 try{
  Object.assign(context,matchContext);
  const publicBoard={...state,randomState:1,lastAction:null,log:[]};
  const ply=Number.isFinite(matchContext?.remainingSeconds)?Math.max(0,120-Math.ceil(matchContext.remainingSeconds/5)):0;
  const decide=controller();
  restore(plan||[]);
  const {action}=publicBoard.phase==='keeperReact'
   ? r.analyzeTacticalAction(publicBoard,{modelWeights:null,selectionSeed,matchContext})
   : decide(publicBoard,ply,selectionSeed);
  self.postMessage({requestId,action,researchPlan:queue});
 }catch(err){self.postMessage({requestId,error:err.message})}
};
