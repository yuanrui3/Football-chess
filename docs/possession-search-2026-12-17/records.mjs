// Pack or verify the exact records for this study. Restore is additive.
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync}from'node:fs';
import {gzipSync,gunzipSync}from'node:zlib';
import {createHash}from'node:crypto';
import {file,json,read,hash,code,schedule}from'./arena.mjs';
import assert from'node:assert/strict';
const digest=data=>createHash('sha256').update(data).digest('hex');
const roots={};
function add(root,jobs){
 roots[root]=jobs.map(j=>j.id+'.json').sort();
 assert.equal(roots[root].length,new Set(roots[root]).size);
}
for(const k of ['reference-lock','selfplay-lock','freeze','rep-lock','timing-lock','ablation-lock','fallback-lock']){
 const pin=json(k+'.json');
 assert.equal(pin.engineHash,hash(read('../../dist/engine.js')));
 for(const [name,key]of Object.entries(pin.files))assert.equal(hash(read(name)),key,name);
}
for(const root of ['reference','challenger','timing'])add(root,schedule('test'));
add('learn',json('selfplay-lock.json').jobs);
add('dev/alpha-fast',['casual','fast'].flatMap(k=>schedule('train',[k]).slice(0,18)));
for(const name of ['beta','geometry','possession'])for(const opp of ['casual','fast']){
 add('dev/'+name+'-'+opp,schedule('train',[opp]).slice(0,opp==='fast'?24:18));
}
add('rep-challenge',json('rep-lock.json').jobs);
for(const root of ['ablation','fallback'])add(root,json('ablation-lock.json').jobs);
const paths=Object.entries(roots).flatMap(([k,files])=>files.map(f=>k+'/'+f)).sort();
assert.equal(paths.length,882);
const archive='records.json.gz',index='records-index.json';
const command=process.argv[2]||'verify';
assert(['verify','pack','restore'].includes(command));
if(command==='pack'){
 for(const [p,names]of Object.entries(roots))assert.deepEqual(readdirSync(file(p)).sort(),names,p);
 const data=Object.fromEntries(paths.map(p=>[p,JSON.parse(read(p))]));
 const raw=Buffer.from(JSON.stringify(data)),zip=gzipSync(raw,{level:9});
 const meta={count:paths.length,records:digest(raw),archive:digest(zip),bytes:zip.length,folders:Object.fromEntries(Object.entries(roots).map(([k,v])=>[k,v.length]))};
 if(existsSync(file(archive)))assert.deepEqual(json(index),meta);
 else{
  writeFileSync(file(archive),zip,{flag:'wx'});
  writeFileSync(file(index),JSON.stringify(meta,null,2)+'\n',{flag:'wx'});
 }
}
const meta=json(index),zip=readFileSync(file(archive));
assert.equal(zip.length,meta.bytes);assert.equal(digest(zip),meta.archive);
const plain=gunzipSync(zip);
assert.equal(digest(plain),meta.records);
const data=JSON.parse(plain);
assert.deepEqual(Object.keys(data),paths);
let matched=0,restored=0;
for(const p of paths){
 const s=JSON.stringify(data[p])+'\n';
 if(existsSync(file(p))){
  assert.equal(hash(read(p)),hash(s),'Different existing match record at '+p);
  matched++;
 }else if(command==='restore'){
  mkdirSync(new URL('.',file(p)),{recursive:true});
  writeFileSync(file(p),s,{flag:'wx'});
  restored++;
 }
}
console.log({archive,records:paths.length,matched,restored,bytes:zip.length,sha256:meta.archive});
