import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync,readdirSync} from 'node:fs';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {r,code,hash,view,event,live,clock,engineHash} from '../controller-study-2026-12-16/common.mjs';
export {r,code,hash,view,event,live,clock,engineHash};
export const file=p=>new URL(p,import.meta.url),read=p=>readFileSync(file(p),'utf8').replaceAll('\r\n','\n'),json=p=>JSON.parse(read(p));
export const save=(p,v)=>writeFileSync(file(p),JSON.stringify(v,null,2)+'\n');
export const seed=p=>parseInt(hash('possession-17dec-v1/'+p).slice(0,8),16)||1;
export const sign=t=>t==='white'?1:-1;
export const forms=['aggressive','neutral','defensive'];
export function schedule(split,opponents=['tactical','fast','casual']){
 const list=[];
 for(const opponent of opponents)for(const white of forms)for(const black of forms)for(const side of ['white','black'])for(const kickoff of ['white','black']){
  const id=split+'-'+opponent+'-'+white[0]+black[0]+side[0]+kickoff[0];
  list.push({id,white,black,opponent,side,kickoff,seed:seed('match/'+id)});
 }
 assert.equal(list.length,new Set(list.map(j=>j.seed)).size);
 return list.sort((a,b)=>seed(a.id)-seed(b.id));
}
export const start=j=>r.createGame({mode:'local',minutes:10,seed:j.seed,foulsEnabled:true,kickoff:j.kickoff,formations:{white:j.white,black:j.black}});
export const draw=(j,i,side)=>seed('choice/'+j.id+'/'+i+'/'+side);
export function stock(v,ply,selectionSeed,mode='tactical'){
 const matchContext=clock(ply);
 if(mode==='casual'&&v.phase!=='keeperReact')return {action:r.chooseAIAction(v,{difficulty:'casual',matchContext}),stats:{nodes:0}};
 const opt={nodeLimit:mode==='fast'?350:1400,maxDepth:8,selectionSeed,matchContext,modelWeights:null};
 if(mode==='wide')opt.searchWidths={root:15,kick:4,position:5,bonus:2};
 if(mode==='fixed')opt.selectionSeed=null;
 return r.analyzeTacticalAction(v,opt);
}
export function match(j,player=null){
 const trace=[];
 let s=start(j),xg=[0,0],shots=[0,0];
 for(let i=0;live(s,i);i++){
  const t=r.currentTeam(s),v=view(s),u=draw(j,i,t),own=t===j.side;
  const tic=performance.now();
  const {action,stats}=own&&player&&s.phase!=='keeperReact'?player(v,i,u):stock(v,i,u,own?'tactical':j.opponent);
  const ms=performance.now()-tic;
  const q=event(s,action);
  if(s.phase==='keeperReact'){
   const k=s.pendingShot.scoringTeam===j.side?0:1;xg[k]+=Math.abs(q.x);shots[k]++;
  }
  trace.push([action,q.t.randomState,code(view(q.t)).slice(0,16),q.x||0,stats.nodes,ms,t,s.phase,stats.method||'native']);
  s=q.t;
 }
 return {job:j,xg,shots,goals:[s.score[j.side],s.score[j.side==='white'?'black':'white'],],winner:s.winner,trace,final:code(s)};
}
export function pool(url,path,list,fn,n=8){
 if(!isMainThread){
  parentPort.on('message',async j=>{
   try{const out=await fn(j),p=workerData+'/'+j.id+'.json';
    writeFileSync(file(p+'.tmp'),JSON.stringify(out)+'\n');renameSync(file(p+'.tmp'),file(p));parentPort.postMessage(j.id)
   }catch(e){console.error(j.id,e.message?.slice(0,300),e.stack?.split('\n').slice(1,5).map(l=>l.slice(0,120)));process.exit(1)}
  });return;
 }
 mkdirSync(file(path),{recursive:true});
 const q=list.filter(j=>!existsSync(file(path+'/'+j.id+'.json')));
 const begin=Date.now();let done=list.length-q.length;
 console.log(path,'resume',done,'of',list.length);
 for(let i=0;i<Math.min(n,list.length);i++){
  if(!q.length)break;
  const w=new Worker(new URL(url),{workerData:path,argv:process.argv.slice(2)});
  w.on('message',()=>{done++;if(done%6===0||done===list.length)console.log(path,done,Math.round((Date.now()-begin)/1000),'s');if(q.length)w.postMessage(q.shift());else w.terminate()});
  w.on('error',e=>{console.error(e.message.slice(0,320));process.exit(1)});
  w.on('exit',c=>{if(c&&q.length)process.exit(1)});w.postMessage(q.shift());
 }
}
export function lock(name,files,extra={}){
 const x={engineHash,node:process.version,files:Object.fromEntries(files.map(p=>[p,hash(read(p))])),...extra};
 if(!existsSync(file(name)))save(name,x);assert.deepEqual(x,json(name));
}
