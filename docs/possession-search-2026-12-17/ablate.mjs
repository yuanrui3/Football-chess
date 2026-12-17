// Exploratory component analysis. Use both inexpensive primary opponent
// strata in full. No retuning, and no selection for the replication.
import {hash,read,json,lock,file,match,pool,schedule}from'./arena.mjs';
import {controller}from'./possession.mjs';
import {isMainThread}from'node:worker_threads';
import assert from'node:assert/strict';
const pin=json('freeze.json'),jobs=pin.jobs.filter(j=>['fast','casual'].includes(j.opponent));
assert.equal(jobs.length,72);
const original=read('possession.mjs');
const changed=original.replace('import {runs,board,','const runs=()=>[];\nimport {board,');
assert.notEqual(original,changed);
if(isMainThread){
 for(const [p,h]of Object.entries(pin.files))assert.equal(hash(read(p)),h,p);
 lock('ablation-lock.json',['ablate.mjs','freeze.json'],{
  purpose:'Post hoc matched intervention on 72 primary games against Casual and Fast. Effects relative to the frozen challenger. Disable deliberate off-ball runs or set learned coefficient to zero, one at a time. Everything else, including the 350-node fallback and actual keeper, stays the same. No new model selection.',
  jobs,patched:hash(changed)});
}
const local=changed.replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(file(p).href));
const unstaged=await import('data:text/javascript;base64,'+Buffer.from(local).toString('base64'));
function trial(j){
 const noRun=match(j,unstaged.controller()),noFit=match(j,controller({fit:0}));
 return {noRun,noFit};
}
pool(import.meta.url,'ablation',jobs,trial,+process.argv[2]||4);
