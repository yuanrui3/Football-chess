import {json,save,schedule}from'./arena.mjs';
import assert from 'node:assert/strict';
const paths=['beta','geometry','possession'];
const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
const sd=x=>Math.sqrt(x.reduce((a,b)=>a+(b-mean(x))**2,0)/(x.length-1));
const stat=x=>({n:x.length,mean:mean(x),se:sd(x)/Math.sqrt(x.length)});
function compare(opp,n){
 const rr=schedule('train',[opp]).slice(0,n).map(j=>{
  const row={job:j};
  for(const m of paths){
   const g=json('dev/'+m+'-'+opp+'/'+j.id+'.json');assert.deepEqual(j,g.job);
   row[m]={for:g.xg[0],against:g.xg[1],net:g.xg[0]-g.xg[1],goal:g.goals[0]-g.goals[1]};
  }
  return row;
 });
 return {byMode:Object.fromEntries(paths.map(m=>[m,{net:stat(rr.map(v=>v[m].net)),attack:mean(rr.map(v=>v[m].for)),defense:mean(rr.map(v=>v[m].against))}])),
 modelEffect:stat(rr.map(v=>v.possession.net-v.geometry.net)),replyVsBeta:stat(rr.map(v=>v.geometry.net-v.beta.net)),boards:rr};
}
const fast=compare('fast',24),casual=compare('casual',18);
const ranking=paths.map(m=>[m,(fast.byMode[m].net.mean+casual.byMode[m].net.mean)/2]).sort((a,b)=>b[1]-a[1]);
const result={note:'Development only. Equal weight per opponent. All three policies share Fast fallbacks vs Fast and Casual fallbacks vs Casual. Select once, deploy the selected planner with the Fast fallback against all evaluation opponents.',fast,casual,ranking};
save('development.json',result);
console.log({ranking,fast:fast.byMode,casual:casual.byMode,fit:[fast.modelEffect,casual.modelEffect]});
