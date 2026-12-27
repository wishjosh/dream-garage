import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSave,transact} from '../dist/garage-core.mjs';
import {readCoupeGarage,packCoupeGarage} from '../dist/race-coupes/save.mjs';
import {SAVE_KEY,BACKUP_KEY,readSnapshot,prepareReset,hasProgress,applyImport,prepareRestore,applyRestore} from '../dist/save-transfer.mjs';

class MemoryStorage{
 constructor(raw){this.data=new Map([['captains-aquarium:save','unrelated'],['dream-garage:drive:steering:v1','buttons']]);if(raw!==null)this.data.set(SAVE_KEY,raw);}
 getItem(key){return this.data.get(key)??null;}
 setItem(key,value){this.data.set(key,String(value));}
 removeItem(key){this.data.delete(key);}
}
function played(){
 const save=readCoupeGarage(normalizeSave({version:1,coins:5000,races:12,view:'hood',assist:false,auto:true,courseBest:{'city-geometry-1':{tavaculo:60}}}));
 assert.ok(transact(save,'coupe-d','engine-sprint').ok);
 save.car=save.lastCars.hyper='coupe-d';save.unlocked=['car:coupe-d','sticker:star'];save.livery['coupe-d'].sticker='star';
 return JSON.stringify(packCoupeGarage(save));
}

test('starting over clears everything earned and keeps how the player drives',()=>{
 const raw=played(),storage=new MemoryStorage(raw);
 assert.ok(hasProgress(readSnapshot(storage).save));
 const reset=prepareReset(storage);
 assert.equal(storage.getItem(SAVE_KEY),raw,'asking changes nothing');
 applyImport(storage,reset);
 const now=readSnapshot(storage).save,garage=readCoupeGarage(now);
 assert.equal(hasProgress(now),false);
 assert.deepEqual([now.coins,now.races,now.medals,now.courseBest??{}],[0,0,normalizeSave(null).medals,{}]);
 assert.deepEqual([now.view,now.assist,now.auto],['hood',false,true]);
 assert.deepEqual([garage.car,garage.garage['coupe-d'].engine,garage.unlocked],['coupe-c','engine-stock',[]]);
 assert.deepEqual(garage.livery,readCoupeGarage(normalizeSave(null)).livery);
 assert.equal(storage.getItem('captains-aquarium:save'),'unrelated');
 assert.equal(storage.getItem('dream-garage:drive:steering:v1'),'buttons');
});

test('a reset can be taken back to the exact earlier record',()=>{
 const raw=played(),storage=new MemoryStorage(raw);
 applyImport(storage,prepareReset(storage));
 // The running game writes its own form of the empty garage straight away.
 storage.setItem(SAVE_KEY,JSON.stringify(packCoupeGarage(readCoupeGarage(readSnapshot(storage).save))));
 const kept=prepareRestore(storage);
 assert.ok(hasProgress(kept.save));
 applyRestore(storage,kept);
 assert.equal(storage.getItem(SAVE_KEY),raw);
});

test('a fresh garage has nothing to reset, so the kept record is never replaced by an empty one',()=>{
 assert.equal(hasProgress(readSnapshot(new MemoryStorage(null)).save),false);
 assert.equal(hasProgress(packCoupeGarage(readCoupeGarage(normalizeSave(null)))),false);
 for(const part of [{coins:1},{races:1},{owned:['paint-mint']}])assert.ok(hasProgress(normalizeSave({version:1,...part})),JSON.stringify(part));
});

test('a damaged record can be reset and is kept as it was',()=>{
 const storage=new MemoryStorage('{broken');
 applyImport(storage,prepareReset(storage));
 assert.equal(readSnapshot(storage).save.coins,0);
 assert.equal(JSON.parse(storage.getItem(BACKUP_KEY)).raw,'{broken');
});
