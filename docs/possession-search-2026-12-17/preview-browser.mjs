// Optional end-to-end smoke test. Run with Playwright on NODE_PATH and
// Chrome installed. This opens only a temporary, isolated headless profile.
import {createRequire} from 'node:module';
import {serve} from './preview.mjs';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const {chromium} = createRequire(import.meta.url)('playwright');
const server=serve(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port;
let browser;
try {
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 const errors=[],workers=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('worker',worker=>workers.push(new URL(worker.url()).pathname));
 page.on('response',res=>{if(!res.ok()&&/\.m?js(\?|$)/.test(res.url()))errors.push(res.url())});
 await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
 await page.goto(url);
 assert.equal(await page.locator('#aiDifficulty').inputValue(),'possession');
 assert.equal(await page.locator('#whiteDifficulty').inputValue(),'tactical');
 await page.locator('#mode').selectOption('watch');
 await page.locator('#whiteDifficulty').selectOption('possession');
 if(await page.locator('#aiPace').count()){
  const v=await page.locator('#aiPace').evaluate(el=>[...el.options].map(q=>q.value).sort((a,b)=>Number(a)-Number(b))[0]);
  if(v)await page.locator('#aiPace').selectOption(v);
 }
 await page.locator('#startBtn').click();
 await page.waitForFunction(()=>{
   const m=JSON.parse(localStorage.getItem('football-chess-match-v4')||'null');
   return m?.paused||m?.history?.length>=10;
 },null,{timeout:85000});
 const outcome=await page.evaluate(()=>{
  const m=JSON.parse(localStorage.getItem('football-chess-match-v4'));
  return {difficulty:[m.whiteDifficulty,m.aiDifficulty],phase:m.game.phase,history:m.history.length,paused:m.paused,toast:document.querySelector('#toast').innerText};
 });
 console.log({outcome,workers:workers.length,errors});
 assert.deepEqual(outcome.difficulty,['possession','possession']);
 assert(!outcome.paused&&outcome.history>=10);
 assert(workers.filter(v=>v==='/ai-worker.js').length>=10);
 assert.deepEqual(errors,[]);
} finally {
 await browser?.close();
 server.close();server.closeAllConnections();
}
