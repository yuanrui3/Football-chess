import {schedule,lock,pool,match} from './arena.mjs';
import {isMainThread} from 'node:worker_threads';
const jobs=schedule('test');
if(isMainThread)lock('reference-lock.json',['reference.mjs','design.json','arena.mjs','../controller-study-2026-12-16/common.mjs','../queen-counter-2026-12-16/core.mjs'],{jobs});
pool(import.meta.url,'reference',jobs,j=>match(j),+process.argv[2]||10);
