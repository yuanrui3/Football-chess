// Export a local, self-contained research controller for independent testing.
// It has no dependency on the harness, previous studies or evaluation seeds.
import {read,json,file,hash,r,start,event,draw,view} from './arena.mjs';
import {writeFileSync,mkdirSync,readFileSync}from'node:fs';
import {execFileSync}from'node:child_process';
import {fileURLToPath}from'node:url';
import assert from'node:assert/strict';
const pin=json('freeze.json'),engine=read('../../dist/engine.js');
assert.equal(hash(engine),pin.engineHash);
for(const [f,h]of Object.entries(pin.files))assert.equal(hash(read(f)),h,f);
const parts={};
for(const f of ['possession.mjs','features.mjs','plays.mjs','runs.mjs'])parts[f]=read(f);
parts['engine.mjs']=engine+'\nexport {rankedTacticalActions,tacticalTackleRisk,tacticalShots};\n';
parts['arena.mjs']=`import * as r from './engine.mjs';
export {r};
export const view=state=>({...state,randomState:1,log:[],lastAction:null});
const model=${JSON.stringify(json('model.json'))};
export const json=()=>model;
export function stock(board,ply,selectionSeed,mode='tactical'){
 return r.analyzeTacticalAction(board,{
  maxDepth:8,nodeLimit:mode==='fast'?350:1400,modelWeights:null,selectionSeed,
  matchContext:{durationSeconds:600,remainingSeconds:Math.max(0,600-5*ply)}
 });
}
`;
parts['index.mjs']=`import {stock,view} from './arena.mjs';
import {controller} from './possession.mjs';
export * as rules from './engine.mjs';
function wrap(choose){
 return function decide(state,ply,selectionSeed){
  if(!Number.isSafeInteger(ply)||ply<0)throw Error('Expected a zero-based action index');
  if(!Number.isInteger(selectionSeed)||selectionSeed<0||selectionSeed>0xffffffff)throw Error('Expected an independent uint32 draw');
  const board=view(state);
  return board.phase==='keeperReact'?stock(board,ply,selectionSeed):choose(board,ply,selectionSeed);
 };
}
export const createPossession=()=>wrap(controller({native:'fast'}));
export const createTactical=()=>wrap(stock);
`;
// A smoke test contains public inputs and reference answers from one
// *development* match. No primary or stress evaluation positions.
const row=json('development.json').fast.boards.find(t=>t.possession.for>.2);
const fixture=json('dev/possession-fast/'+row.job.id+'.json');
let s=start(row.job);const decisions=[];
for(const [i,[a,,,,,,actor,,method]]of fixture.trace.entries()){
 if(actor===row.job.side){
  decisions.push({state:view(s),i,u:draw(row.job,i,actor),method,action:a});
 }
 s=event(s,a).t;
}
parts['smoke.json']=JSON.stringify(decisions)+'\n';
parts['verify.mjs']=`import {createPossession}from'./index.mjs';
import {readFileSync}from'node:fs';
import {createHash}from'node:crypto';
import assert from'node:assert/strict';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8').replaceAll('\\r\\n','\\n');
for(const [name,digest]of Object.entries(JSON.parse(read('sha256.json')))){
 assert.equal(createHash('sha256').update(read(name)).digest('hex'),digest,name);
}
const pick=createPossession();
let n=0;
for(const {state,i,u,method,action}of JSON.parse(read('smoke.json'))){
 const result=pick({...state,randomState:i+227},i,u);
 assert.deepEqual(result.action,action);
 assert.equal(result.stats.method||'native',method);
 n++;
}
console.log('Passed '+n+' recorded decisions.');
`;
parts['README.md']=`# Possession research controller

This local package contains the frozen Football Chess challenger, its fitted coefficients, a full Tactical reference and the matching rules. There are no external runtime libraries. Use Node 24 or a browser module worker. It is separate from the live game.

Run **node verify.mjs** in this directory to check the files and reproduce a development trajectory. The checks do not measure strength.

~~~js
import {createPossession, createTactical, rules} from './index.mjs';
const pick = createPossession();
const reference = createTactical();
const {action, stats} = pick(state, ply, selectionSeed);
~~~

Call the closure only on that side's turns. Create a fresh one per team and per game. Pass the current game state, zero-based action index across both teams and an independent unsigned 32-bit draw for decision variety. The adapter masks hidden chance state before making a choice. The caller resolves the chosen action through the engine. The public rules export is available for a separate simulator. Keep opponents blind to the other controller's future selections.

The reference uses the full native 1,400-node search. Both controllers use the same goalkeeper and a synthetic ten-minute clock, with five seconds per action and fouls enabled in the tested games. Allow the final keeper response after action 120. A planner work count is not a native search-node count. Compare measured time on common positions and total decision time in matches.

The best independent check uses new fixtures and opponents, swaps color and kickoff, and compares net xG against the same opponent under matching initial chance and policy schedules. Score shots after goalkeeper reactions, averaging possible targets of a disguised shot. Keep draws and shotless games.

Engine SHA-256 before the research exports, with LF line endings

${pin.engineHash}
`;
parts['sha256.json']=JSON.stringify(Object.fromEntries(Object.entries(parts).map(([name,s])=>[name,hash(s)])),null,2)+'\n';
const build=file('portable/'),folder=fileURLToPath(build),zip=fileURLToPath(file('Possession-bot.zip'));
mkdirSync(build,{recursive:true});
for(const [name,s]of Object.entries(parts))writeFileSync(new URL(name,build),s);
execFileSync(process.execPath,[fileURLToPath(new URL('verify.mjs',build))],{stdio:'inherit',windowsHide:true});
const tar=process.platform==='win32'?'tar.exe':'bsdtar';
const names=Object.keys(parts).sort();
execFileSync(tar,['-a','-cf',zip,'-C',folder,...names],{windowsHide:true});
assert.equal(readFileSync(zip).subarray(0,2).toString(),'PK');
for(const name of names){
 const copy=execFileSync(tar,['-xOf',zip,name],{windowsHide:true,maxBuffer:2**22});
 assert.equal(hash(copy.toString()),hash(parts[name]),name);
}
console.log('Verified '+names.length+' archive members.');
