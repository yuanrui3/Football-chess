import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {applyAction,checkIntegrity,validateAction} from '../tactical-700-disagreements-2026-11-19/support/game.mjs';
export const file=p=>new URL(p,import.meta.url);
export const read=p=>readFileSync(file(p),'utf8').replaceAll('\r\n','\n');
export const hash=x=>createHash('sha256').update(x).digest('hex');
export const code=x=>hash(JSON.stringify(x));
export const rank=x=>hash('fc-queen-restart-20261216-v1/'+x);
export const seed=x=>parseInt(rank(x).slice(0,8),16)||1;
export const source=read('../../dist/engine.js');
export const engineHash=hash(source);
assert.equal(engineHash,'eb0ab0924c735871ac2186c6e1f0a1ddb450cdd49533413a795a0650c9a89901');
export const r=await import('data:text/javascript;base64,'+Buffer.from(source+'\n export {tacticalShots,tacticalTackleRisk,rankedTacticalActions,planningState,withMatchContext,tacticalActionKey};').toString('base64'));
export const square=p=>r.FILE_LABELS[p.x]+(17-p.y);
export const same=(a,b)=>r.tacticalActionKey(a)===r.tacticalActionKey(b);
export const equalSquare=(a,b)=>a.x===b.x&&a.y===b.y;
export function step(s,a){
  if(a.type!=='skip'||!r.canQuickRelease(s))validateAction(r,s,a);
  const next=applyAction(r,s,a);
  checkIntegrity(r,next,s);
  return next;
}
export function save(path,obj){
  if(existsSync(file(path)))assert.deepEqual(JSON.parse(read(path)),JSON.parse(JSON.stringify(obj)),path+' changed');
  else writeFileSync(file(path),JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
}
export const load=()=>JSON.parse(gunzipSync(readFileSync(file('boards.json.gz'))).toString());
export const view=s=>({...s,log:[],randomState:1,lastAction:null});
export const clock=ply=>({durationSeconds:600,remainingSeconds:Math.max(0,600-ply*5)});
