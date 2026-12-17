import {SourceTextModule,createContext}from'node:vm';
import assert from'node:assert/strict';
import {once}from'node:events';
import {serve,modules}from'./preview.mjs';
import {json,file,r,view,start,event,clock,draw,stock,code}from'./arena.mjs';
import {make}from'./possession.mjs';
import {readFileSync}from'node:fs';
const src=modules(),root=new URL('../../dist/',import.meta.url);
const srv=serve(0);
await once(srv,'listening');
const base='http://127.0.0.1:'+srv.address().port+'/';
try{
 for(const [p,data]of src){
  const res=await fetch(base+p+'?v=test');assert.equal(res.status,200);
  assert.equal(await res.text(),data);
 }
 for(const p of ['engine.js','style.css'])assert.equal((await fetch(base+p)).status,200);
 for(const p of ['research/model.json','../package.json','.git/config','%2E%2E/.env','research/../arena.mjs'])assert.equal((await fetch(base+p)).status,404);
}finally{srv.close();srv.closeAllConnections()}
let posted=null;
const ctx=createContext({self:{postMessage:m=>posted=structuredClone(m)},console,performance,URL,structuredClone});
const links=new Map();
function get(url){
 if(!links.has(url)){
  const name=new URL(url).pathname.slice(1);
  const data=src.get(name)??readFileSync(new URL(name,root),'utf8');
  links.set(url,new SourceTextModule(data,{identifier:url,context:ctx}));
 }
 return links.get(url);
}
const mod=get(base+'ai-worker.js');
await mod.link((path,context)=>get(new URL(path,context.identifier).href));await mod.evaluate();
get(base+'app.js');
const arms=['possession','tactical-fast','tactical','casual'];
const j=json('development.json').fast.boards.find(b=>b.possession.for>.2).job;
let s=start(j),plan=[],num=0,steps=0,continuations=0;
const ctl=make('possession','fast');
const record=json('dev/possession-fast/'+j.id+'.json');
for(const [i,[a]]of record.trace.entries()){
 const t=r.currentTeam(s),selectionSeed=draw(j,i,t),matchContext=clock(i);
 if(i===0||i===1||i===9||i===10){
  for(const k of arms.slice(1)){
   posted=null;
   ctx.self.onmessage({data:{state:s,requestId:i,difficulty:k,selectionSeed,matchContext}});
   const reference=stock(view(s),i,selectionSeed,k==='tactical-fast'?'fast':k);
   assert.deepEqual(posted.action,reference.action);steps++;
  }
 }
 if(t===j.side){
  const expected=s.phase==='keeperReact'?stock(view(s),i,selectionSeed):ctl(view(s),i,selectionSeed);
  posted=null;
  ctx.self.onmessage({data:{state:{...s,randomState:987654321},requestId:i,difficulty:'possession',selectionSeed,matchContext,plan}});
  assert(!posted.error,posted.error);
  assert.deepEqual(posted.action,expected.action);
  assert.deepEqual(posted.action,a);
  num++;if(expected.stats.method==='continue')continuations++;plan=posted.researchPlan;
 }
 s=event(s,a).t;
}
assert(continuations>0);
console.log({previewResponses:num,continuations,standardResponses:steps,assets:src.size,score:record.xg});
