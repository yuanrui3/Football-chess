// Secondary control for a budget confound. What if every turn simply used
// the exact 350-node fallback, without the research planner?
import {stock,lock,match,pool,json,hash,read}from'./arena.mjs';
import {isMainThread}from'node:worker_threads';
import assert from'node:assert/strict';
const {jobs}=json('ablation-lock.json');
if(isMainThread){
 for(const [p,h] of Object.entries(json('freeze.json').files))assert.equal(hash(read(p)),h,p);
 lock('fallback-lock.json',['freeze.json','fallback.mjs','ablation-lock.json'],{
   purpose:'Post hoc check of the lower-cost native fallback. Reuse every Casual and Fast primary pair. No model selection.',jobs});
}
pool(import.meta.url,'fallback',jobs,j=>match(j,(v,i,u)=>stock(v,i,u,'fast')),+process.argv[2]||4);
