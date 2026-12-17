// Optional research-only local preview. Everything is built in memory.
// No disk copy of the app and no edits to production assets.
import {createServer}from'node:http';
import {spawn}from'node:child_process';
import assert from'node:assert/strict';
import {createReadStream,statSync,realpathSync}from'node:fs';
import {extname,resolve,sep}from'node:path';
import {fileURLToPath}from'node:url';
import {file,read,json,hash}from'./arena.mjs';
const root=realpathSync(fileURLToPath(file('../../dist/')));
const source=n=>read('../../dist/'+n);
function replace(s,a,b){assert(s.includes(a),'Required preview hook changed: '+a.slice(0,80));return s.replace(a,b)}
// The pinned game predates the shared bot-levels module. Adapt only the
// preview responses so the research checkout also works with that UI.
function classicUI(ui){
 const settings=`const previewLevels={
  casual:'Casual',tactical:'Tactical','tactical-fast':'Tactical Fast',possession:'Possession'
 };
 const previewLevel=(x,fallback='casual')=>Object.hasOwn(previewLevels,x)?x:fallback;
 `;
 for(const field of ['aiDifficulty','whiteDifficulty']){
  for(const expr of ['saved.'+field,'old.'+field,"$('"+field+"').value"]){
   ui=replace(ui,expr+"==='tactical'?'tactical':'casual'","previewLevel("+expr+")");
  }
 }
 for(const expr of ["saved.coachDifficulty?.[team]","$(prefix+'Difficulty').value"]){
  ui=replace(ui,expr+"==='casual'?'casual':'tactical'","previewLevel("+expr+",'tactical')");
 }
 for(const team of ['white','black']){
  const expr="computerDifficulty('"+team+"')";
  ui=replace(ui,expr+"==='tactical'?'TACTICAL':'CASUAL'","previewLevels["+expr+"].toUpperCase()");
 }
 ui=replace(ui,"aiDifficulty==='tactical'?", "aiDifficulty==='possession'?'Plans passes, collections and runs together.':aiDifficulty==='tactical-fast'?'Uses a shorter search budget.':aiDifficulty==='tactical'?");
 ui=replace(ui,"difficulty==='tactical'?'Tactical':'Casual'","previewLevels[difficulty]");
 ui=ui.replaceAll("difficulty==='tactical'","difficulty!=='casual'");
 ui=replace(ui,"skipMove, chooseAIAction, currentTeam","skipMove, chooseAIAction, analyzeTacticalAction, currentTeam");
 ui=replace(ui,"receive(chooseAIAction(game,{difficulty:level,modelWeights:null,selectionSeed,matchContext}))",
  "receive(level==='tactical-fast'?analyzeTacticalAction(game,{nodeLimit:350,modelWeights:null,selectionSeed,matchContext}).action:chooseAIAction(game,{difficulty:level,modelWeights:null,selectionSeed,matchContext}))");
 return settings+ui;
}
export function modules(){
 const pin=json('freeze.json');
 for(const [p,h]of Object.entries(pin.files))assert.equal(hash(read(p)),h);
 assert.equal(hash(source('engine.js')),pin.engineHash);
 assert.equal(json('final.json').planner,'possession');
 const out=new Map(),classic=!source('app.js').includes('bot-levels.js');
 let html=source('index.html').replaceAll(/(<option value="tactical"[^>]*>[^<]*<\/option>)/g,'$1<option value="possession">Possession · research</option>');
 assert.equal(html.split('value="possession"').length,5);
 html=replace(html,'THE TACTICS TABLE','LOCAL RESEARCH PREVIEW');
 html=replace(html,'<title>Football Chess','<title>Research · Football Chess');
 if(classic)html=html.replaceAll('<option value="tactical">','<option value="tactical-fast">Tactical Fast</option><option value="tactical">');
 out.set('index.html',html);
 if(!classic){
  const levels=replace(source('bot-levels.js'),'export const BOT_LEVELS = Object.freeze({',`export const BOT_LEVELS = Object.freeze({
    possession:Object.freeze({label:'Possession',search:true,nodeLimit:350,help:'Plans passes, collections and runs together. Looks for close knight shots and anticipates defensive replies.'}),`);
  out.set('bot-levels.js',levels);
 }
 let ui=replace(source('app.js'),"aiDifficulty='casual',whiteDifficulty='casual'","aiDifficulty='possession',whiteDifficulty='tactical'");
 if(classic)ui=classicUI(ui);
 ui=replace(ui,'function scheduleAI(){','const researchPlan={};\nfunction scheduleAI(){');
 ui=replace(ui,'const progress=event.data.progress;',`if(event.data.researchPlan)researchPlan[actor]=event.data.researchPlan;
        if(difficulty==='possession'&&event.data.error){fail(new Error(event.data.error));return;}
        const progress=event.data.progress;`);
 ui=replace(ui,'aiWorker.postMessage({requestId,state:game,difficulty,selectionSeed,matchContext});',`aiWorker.postMessage({requestId,state:game,difficulty,selectionSeed,matchContext,plan:researchPlan[actor]||[]});`);
 ui=replace(ui,"const completedOrFallback=(level=difficulty)=>{","const completedOrFallback=(level=difficulty)=>{if(difficulty==='possession'){fail(new Error('Research worker unavailable or timed out. Resume to retry.'));return;}");
 ui=replace(ui,'const fallback=(level=difficulty)=>{',"const fallback=(level=difficulty)=>{if(difficulty==='possession'){fail(new Error('Research mode requires web workers.'));return;}");
 out.set('app.js',ui);
 let worker=source('ai-worker.js');
 if(classic){
  worker=replace(worker,"difficulty==='tactical'","difficulty==='tactical'||difficulty==='tactical-fast'");
  worker=replace(worker,'analyzeTacticalAction(state,{','analyzeTacticalAction(state,{nodeLimit:difficulty===\'tactical-fast\'?350:1400,');
 }
 out.set('ai-worker.js',worker+read('preview-worker.js'));
 out.set('research/engine.mjs',source('engine.js')+'\nexport {tacticalShots,tacticalTackleRisk,rankedTacticalActions};\n');
 const arena=`import * as r from './engine.mjs';
export {r};
export const view=s=>({...s,randomState:1,lastAction:null,log:[]});
export const context={};
export const json=()=>(${JSON.stringify(json('model.json'))});
export function stock(v,i,selectionSeed,mode){
 return r.analyzeTacticalAction(v,{maxDepth:8,nodeLimit:mode==='fast'?350:1400,selectionSeed,matchContext:context,modelWeights:null});
}`;
 out.set('research/arena.mjs',arena);
 for(const p of ['features','plays','runs'])out.set('research/'+p+'.mjs',read(p+'.mjs'));
 // App creates a new worker for every action. Pass only the remaining
 // conditional sequence back to the same side and guard it by queueKey.
 const play=replace(read('possession.mjs'),'let queue=[];','queue=[];');
 out.set('research/possession.mjs',play+'\nexport let queue=[];export const restore=a=>{queue=a;};\n');
 return out;
}
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.wasm':'application/wasm','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.m4a':'audio/mp4','.webm':'audio/webm'};
export function serve(port=47821){
 const dyn=modules();
 const srv=createServer((req,res)=>{
  try{
   if(req.headers.host!=='127.0.0.1:'+srv.address().port||!['GET','HEAD'].includes(req.method))throw Error();
   const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).slice(1)||'index.html';
   const mime=types[extname(path)];
   if(!mime||path.split('/').some(p=>p.startsWith('.')||p.includes('\\')||p.includes(':')))throw Error();
   res.setHeader('Content-Type',mime+(mime.startsWith('text/')?'; charset=utf-8':''));
   res.setHeader('Cache-Control','no-store');
   res.setHeader('X-Content-Type-Options','nosniff');
   if(dyn.has(path)){res.end(dyn.get(path));return}
   const p=realpathSync(resolve(root,path));
   if(!p.startsWith(root+sep)||!statSync(p).isFile())throw Error();
   createReadStream(p).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404);res.end();}
 });
 return srv.listen(port,'127.0.0.1');
}
if(import.meta.main){
 const srv=serve();
 srv.on('listening',()=>{
  const url='http://127.0.0.1:'+srv.address().port+'/';
  console.log('Open '+url+'  |  Stop with Ctrl+C');
  if(process.argv.includes('--open')&&process.platform==='win32'){
   const proc=spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'});
   proc.on('error',()=>console.log('Open the link above in a browser.'));
   proc.unref();
  }
 });
 srv.on('error',e=>{
  console.error(e.code==='EADDRINUSE'?'Port 47821 is busy. Close the other preview first.':e.message);
  process.exitCode=1;
 });
}
