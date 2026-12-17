import {createRequire}from'node:module';
import assert from'node:assert/strict';
import {fileURLToPath}from'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1120,height:765}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('replay.html',import.meta.url).href);
 await page.locator('#pitch').waitFor();
 assert.equal(await page.locator('#step').inputValue(),'4');
 await page.screenshot({path:fileURLToPath(new URL('replay.png',import.meta.url)),fullPage:true});
 await page.getByText('Reset pass').click();
 for(let i=0;i<15;i++){
  assert.equal(await page.locator('#pitch g[transform]').count(),22);
  assert.equal(await page.locator('#step').inputValue(),String(i));
  await page.locator('#next').click();
 }
 await page.setViewportSize({width:375,height:800});
 await page.getByText('Shot',{exact:true}).click();
 await page.keyboard.press('ArrowRight');
 assert((await page.locator('#note').innerText()).includes('0.492'));
 assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log('15 steps, sheet reset, keyboard and mobile checks passed.');
 await page.setViewportSize({width:1016,height:625});
 await page.goto(new URL('strength.svg',import.meta.url).href);
 assert.equal(await page.locator('svg circle').count(),8);
 await page.screenshot({path:fileURLToPath(new URL('strength.png',import.meta.url))});
 console.log('Eight strength intervals rendered.');
}finally{await browser.close()}
