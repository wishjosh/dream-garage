import test from 'node:test';
import assert from 'node:assert/strict';
import {STRAIGHT_PRIZES,normalizeStraight,winStraight} from '../dist/drag/straight-prizes.mjs?v=songdo-garden-1';
import {RIVALS} from '../dist/drag/drag-rules.mjs?v=songdo-garden-1';
import {normalizeSave} from '../dist/garage-core.mjs?v=songdo-garden-1';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs?v=songdo-garden-1';
import {createTransfer,parseTransfer,readSnapshot,SAVE_KEY,writeLiveSave} from '../dist/save-transfer.mjs?v=songdo-garden-1';

const fresh=()=>readCoupeGarage(normalizeSave({version:1,coins:270,races:7,owned:['engine-sprint']}));
const disk=save=>JSON.parse(JSON.stringify(packCoupeGarage(save)));

test('every rival of the drag race pays once, the first time it is beaten',()=>{
  assert.equal(STRAIGHT_PRIZES.length,RIVALS.length);
  let save=fresh(),total=0;
  for(const rival of [0,0,1,0,2,2,1]){const paid=winStraight(save,rival);save=paid.save;total+=paid.prize;}
  assert.equal(total,1000);
  assert.equal(save.coins,1270);
  assert.deepEqual(save.straight,[0,1,2]);
  for(const key of [3,4]){
    const paid=winStraight(save,key);assert.equal(paid.prize,STRAIGHT_PRIZES[key]);
    save=readCoupeGarage(parseTransfer(createTransfer(disk(paid.save))).save);
    assert.equal(winStraight(save,key).prize,0);
  }
  assert.deepEqual(save.straight,[0,1,2,3,4]);
  assert.equal(winStraight(save,5).prize,0);
});

test('a beaten rival is remembered in the save, in a copy of it, and nowhere an older version would trip over',()=>{
  const before=fresh(),{save}=winStraight(before,1),stored=disk(save);
  assert.deepEqual(Object.keys(stored).sort(),Object.keys(disk(before)).sort());
  assert.deepEqual(stored.cups.garageCoupes.straight,[1]);
  const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
  writeLiveSave(storage,null,packCoupeGarage(save));
  const again=readCoupeGarage(readSnapshot(storage).save);
  assert.equal(again.coins,570);
  assert.equal(winStraight(again,1).prize,0);
  assert.equal(winStraight(again,0).prize,200);
  assert.ok(data.get(SAVE_KEY));
  const copy=readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(again))).save);
  assert.deepEqual(copy.straight,[1]);
  assert.equal(copy.coins,570);
});

test('a save without the drag race keeps its shape, and a damaged list is cleaned',()=>{
  assert.equal(Object.hasOwn(disk(fresh()).cups.garageCoupes,'straight'),false);
  assert.deepEqual(normalizeStraight([2,2,'0',9,-1,null,0]),[0,2]);
  for(const bad of [undefined,null,'012',{0:0},5])assert.deepEqual(normalizeStraight(bad),[]);
});
