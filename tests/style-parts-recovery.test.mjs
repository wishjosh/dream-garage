import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSave} from '../dist/garage-core.mjs';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {STYLE_OPTIONS} from '../dist/race-coupes/style-options.mjs';
import {SAVE_KEY,readSnapshot,writeLiveSave,applyImport,applyRestore,prepareReset,prepareRestore} from '../dist/save-transfer.mjs';

const groups=Object.keys(STYLE_OPTIONS);
const memory=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};};
function bought(){
 const store=memory(),save=readCoupeGarage(normalizeSave({version:1,coins:900,races:4}));
 save.unlocked=['wing:lip','glass:smoke','exhaust:quad'];
 Object.assign(save.livery['coupe-c'],{wing:'lip',glass:'smoke',exhaust:'quad'});
 writeLiveSave(store,null,packCoupeGarage(save));
 return store;
}
// d6e2155 rewrites the save on start: unknown unlock keys and look fields go, the wallet stays.
function oldRelease(store,change=()=>{}){
 const raw=JSON.parse(store.getItem(SAVE_KEY)),ext=raw.cups.garageCoupes;
 ext.unlocked=ext.unlocked.filter(key=>!groups.includes(key.split(':')[0]));
 for(const look of Object.values(ext.livery))for(const group of groups)delete look[group];
 change(raw);
 store.setItem(SAVE_KEY,JSON.stringify(raw));
}
const open=store=>{const current=readSnapshot(store),save=readCoupeGarage(current.save);writeLiveSave(store,current.raw,packCoupeGarage(save));return save;};

test('paid style parts and the fitted look return after a cached older release rewrites the save',()=>{
 const store=bought(),before=open(store);
 oldRelease(store,raw=>{raw.races+=2;raw.coins+=300;});
 const after=open(store);
 assert.deepEqual(after.unlocked,before.unlocked);
 assert.deepEqual(after.livery,before.livery);
 assert.equal(after.coins,1200);
 oldRelease(store);
 assert.deepEqual(open(store).livery,before.livery);
 assert.equal(readSnapshot(store).recovered,undefined);
});
test('starting over and restoring keep their own list of style parts',()=>{
 const store=bought();
 applyImport(store,prepareReset(store));
 assert.deepEqual(open(store).unlocked,[]);
 applyRestore(store,prepareRestore(store));
 assert.ok(open(store).unlocked.includes('glass:smoke'));
});
test('a reset or an earlier record written by the older release does not collect the parts',()=>{
 const reset=bought();
 oldRelease(reset,raw=>{raw.races=0;raw.coins=0;});
 assert.ok(!open(reset).unlocked.includes('glass:smoke'));
});
test('a damaged spare record never blocks the main save',()=>{
 const store=bought();
 oldRelease(store);store.setItem('hojin-city-gp:style-parts:v1','{');
 const save=open(store);
 assert.equal(save.coins,900);
 assert.ok(save.unlocked.includes('wing:lip'));
});
