// Optional research harness entry point. Use one closure per side and
// match. Pass the global zero-based action index and an independent draw
// for tie-breaking, never the game's chance seed.
import assert from 'node:assert/strict';
import {hash,json,read,stock,view,r,engineHash} from './arena.mjs';
import {controller} from './possession.mjs';
const pin=json('freeze.json');
assert.equal(pin.engineHash,engineHash);
for(const f of ['arena.mjs','plays.mjs','runs.mjs','possession.mjs','model.json','features.mjs','final.json']){
 assert.equal(hash(read(f)),pin.files[f],f);
}
export function createPossession(){
 const act=controller({native:'fast'});
 return function decide(state,ply,selectionSeed){
  if(!Number.isSafeInteger(ply)||ply<0)throw Error('Expected a zero-based action index');
  if(!Number.isInteger(selectionSeed)||selectionSeed<0||selectionSeed>0xffffffff)throw Error('Expected an independent uint32 draw');
  const board=view(state);
  return board.phase==='keeperReact'?stock(board,ply,selectionSeed):act(board,ply,selectionSeed);
 };
}
