import {schedule,pool,lock,match,json,code,hash,read}from'./arena.mjs';
import {isMainThread}from'node:worker_threads';
import assert from'node:assert/strict';
const config=json('final.json');
const {make}=await import('./'+config.planner+'.mjs');
const selection=json('development.json').ranking[0][0];
assert.equal(config.planner,selection);
const replication=process.argv[2]==='replicate';
const jobs=replication?schedule('rep',['fixed','wide','counter']):schedule('test');
const path=replication?'rep-challenge':'challenger';
if(isMainThread){
 const files=['challenge.mjs','arena.mjs','design.json','reference-lock.json','development.mjs','development.json','final.json','beta.mjs','runs.mjs','plays.mjs','possession.mjs','model.json','features.mjs','geometry.mjs','fit.mjs','selfplay.mjs','selfplay-lock.json'];
 assert.deepEqual(schedule('test'),json('reference-lock.json').jobs);
 const testIDs=new Set(jobs.map(j=>j.seed));
 for(const j of [...json('selfplay-lock.json').jobs,...schedule('train')])assert(!testIDs.has(j.seed));
 if(replication){
  for(const j of schedule('test'))assert(!testIDs.has(j.seed));
  const skip=json('freeze.json');for(const f of files)assert.equal(skip.files[f],hash(read(f)));
  lock('rep-lock.json',[...files,'rep-opponent.mjs','rep-design.json'],{jobs});
 }else lock('freeze.json',files,{jobs});
}
const play=j=>make(config.planner,config.native);
const trial=replication?(await import('./rep-opponent.mjs')).runPair:j=>match(j,play(j));
pool(import.meta.url,path,jobs,trial,+process.argv[3]||9);
