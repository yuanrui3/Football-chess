import {readFileSync,writeFileSync,existsSync,renameSync,mkdirSync} from 'node:fs';
import {isMainThread,parentPort,Worker} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {engineHash,load,r,step,view,clock,hash,code} from '../queen-counter-2026-12-16/core.mjs';
export {engineHash,load,r,step,view,clock,hash,code};
export const file=p=>new URL(p,import.meta.url),read=p=>readFileSync(file(p),'utf8').replaceAll('\r\n','\n'),json=p=>JSON.parse(read(p));
export const seed=x=>parseInt(hash('fc/controller-split-16dec26/v1/'+x).slice(0,8),16)||1;
export function save(p,data){writeFileSync(file(p),JSON.stringify(data,null,2)+'\n')}
export function lock(name,files,more={}){
 const pins={engineHash,files:Object.fromEntries(files.map(f=>[f,hash(read(f))])),...more};
 if(!existsSync(file(name)))save(name,pins);
 assert.deepEqual(json(name),pins);
}
export function choose(s,i,cap,sched,casual=false){
 const v=view(s),matchContext=clock(i);
 if(casual&&s.phase!=='keeperReact')return {a:r.chooseAIAction(v,{difficulty:'casual',matchContext}),n:0};
 const rep=r.analyzeTacticalAction(v,{nodeLimit:cap,maxDepth:8,modelWeights:null,selectionSeed:sched,matchContext});
 assert(rep.stats.nodes<=cap);
 return {a:rep.action,n:rep.stats.nodes};
}
export const live=(s,i)=>s.phase!=='finished'&&(i<120||s.phase==='keeperReact');
export function event(s,a){
 const t=step(s,a);
 let x=0;
 if(s.phase==='keeperReact'){
  const p=r.shotChance(s,undefined,undefined,a.type==='move'?a:undefined);
  const o=t.lastAction?.triggeringAction??t.lastAction;
  assert(Math.abs(p-(o.combinedProbability??o.shotModel?.goalProbability??o.shotModel?.probability))<1e-10);
  x=p*(s.pendingShot.scoringTeam==='white'?1:-1);
 }
 return {t,x};
}
export function pool(url,dir,jobs,fn,n=10){
 const path=k=>file(dir+'/'+k+'.json');
 if(!isMainThread){
  parentPort.on('message',async job=>{
   try{
    const out=await fn(job),dest=path(job.id),tmp=fileURLToPath(dest)+'.tmp';
    writeFileSync(tmp,JSON.stringify(out)+'\n');renameSync(tmp,dest);parentPort.postMessage(job.id);
   }catch(e){console.error(job.id,e.message,e.stack.split('\n').slice(1,5).map(x=>x.slice(0,125)));process.exit(1)}
  });return;
 }
 mkdirSync(file(dir),{recursive:true});
 const q=jobs.filter(z=>!existsSync(path(z.id)));
 let done=jobs.length-q.length;
 const start=Date.now(),next=w=>q.length?w.postMessage(q.shift()):w.terminate();
 const count=Math.min(n,q.length);
 console.log(dir,q.length,'remaining');
 for(let i=0;i<count;i++){
  const w=new Worker(new URL(url));
  w.on('message',()=>{done++;if(done%10===0||done===jobs.length)console.log(done,Math.round((Date.now()-start)/1000)+'s');next(w)});
  w.on('error',e=>{console.error(e.message);process.exit(1)});
  w.on('exit',c=>{if(c&&q.length){console.error('early exit');process.exit(1)}});
  next(w);
 }
}
