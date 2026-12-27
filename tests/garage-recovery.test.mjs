import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {ASSET_VERSION} from '../dist/race-coupes/catalog.mjs';
import {courseURL,pageURL} from '../dist/race-courses.mjs';
import {newGarageCourseURL} from '../dist/new-garage-main-state.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {SAVE_KEY,readSnapshot,writeLiveSave,applyImport,applyRestore,prepareImport,prepareRestore,prepareReset,createTransfer} from '../dist/save-transfer.mjs';
import {loadRaceCoupes,readCarFile,retainCars} from '../dist/race-coupes/fleet.mjs';

test('all internal page links replace stale v without changing a deployment path or pending cup',()=>{
 for(const path of ['/','/game/','/game/season/index.html'])for(const marker of ['','v=stale&','v=old&v=older&']){
  const href='https://example.test'+path+'?'+marker+'launch-cup=rookie&cup-return=tour#here';
  for(const url of [pageURL(href),new URL(courseURL(href,'park')),new URL(newGarageCourseURL(href,'rhythm','cups'))]){
   assert.equal(url.pathname,path);
   assert.deepEqual(url.searchParams.getAll('v'),[ASSET_VERSION]);
   assert.equal(url.searchParams.get('launch-cup'),'rookie');
   assert.equal(url.searchParams.get('cup-return'),'tour');
   assert.equal(url.hash,'#here');
  }
 }
 const read=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
 for(const name of ['manifest','manifest-android']){
  assert.equal(new URL(JSON.parse(read(name+'.webmanifest')).start_url,'https://example.test/').searchParams.get('v'),ASSET_VERSION);
 }
 for(const page of ['game.mjs','credits.html'])assert.ok(read('index.html').includes('./'+page+'?v='+ASSET_VERSION+'"'));
});

function purchased(){
 const data=new Map(),store={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
 const save=readCoupeGarage(normalizeSave({version:1,coins:200,races:6}));
 save.car=save.lastCars.hatch='hatch-b';save.unlocked=['car:hatch-b'];save.livery['hatch-b'].number=0;
 save.courseBest['city-geometry-1']={'hatch-b':62};
 const current=packCoupeGarage(save);
 writeLiveSave(store,null,current);
 return {store,current};
}
function oldWriter(store){
 const raw=JSON.parse(store.getItem(SAVE_KEY)),ext=raw.cups.garageCoupes;
 ext.car='coupe-c';ext.unlocked=[];
 for(const slots of [ext.livery,ext.garage,...Object.values(ext.courseBest)]){
  for(const id of Object.keys(slots))if(!['coupe-c','coupe-d'].includes(id))delete slots[id];
 }
 store.setItem(SAVE_KEY,JSON.stringify(raw));
}
const unlocked=store=>readCoupeGarage(readSnapshot(store).save).unlocked;
test('recover only missing purchases from a two-car startup rewrite, without a second payment',()=>{
 const {store,current}=purchased();
 oldWriter(store);
 const snapshot=readSnapshot(store);
 assert.deepEqual(snapshot.save.cups.garageCoupes,current.cups.garageCoupes);
 assert.equal(snapshot.save.coins,200);
 assert.equal(store.getItem(SAVE_KEY),snapshot.raw);
 writeLiveSave(store,snapshot.raw,snapshot.save);
 assert.equal(readSnapshot(store).recovered,undefined);
});
test('imports, reset and explicit restore replace local ownership even with the same balance',()=>{
 const {store}=purchased();
 oldWriter(store);
 const blank=packCoupeGarage(readCoupeGarage(normalizeSave({version:1,coins:200,races:6})));
 applyImport(store,prepareImport(store,createTransfer(blank)));
 oldWriter(store);assert.deepEqual(unlocked(store),[]);
 applyRestore(store,prepareRestore(store));oldWriter(store);
 assert.deepEqual(unlocked(store),['car:hatch-b']);
 applyImport(store,prepareReset(store));assert.deepEqual(unlocked(store),[]);
 store.setItem(SAVE_KEY,JSON.stringify(blank));oldWriter(store);
 assert.deepEqual(unlocked(store),['car:coupe-d']);
});
test('a blocked or mismatching spare slot never breaks a valid primary record',()=>{
 const {store,current}=purchased();oldWriter(store);
 store.setItem(SAVE_KEY,JSON.stringify({...JSON.parse(store.getItem(SAVE_KEY)),coins:800}));
 assert.deepEqual(unlocked(store),['car:coupe-d']);
 const blocked={getItem:k=>{if(k!==SAVE_KEY)throw Error();return store.getItem(k)},setItem:store.setItem};
 assert.equal(readSnapshot(blocked).save.coins,800);
 writeLiveSave(blocked,store.getItem(SAVE_KEY),current);
 assert.deepEqual(unlocked(blocked),['car:hatch-b']);
});

test('the download clock restarts on each chunk and aborts an idle stream',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let stream;
 t.mock.method(globalThis,'fetch',async(url,{signal})=>new Response(new ReadableStream({start(c){
  stream=c;signal.addEventListener('abort',()=>c.error(signal.reason));
 }})));
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 const slow=readCarFile('slow',100);
 await flush();
 for(let i=0;i<5;i++){
  t.mock.timers.tick(90);stream.enqueue(Uint8Array.of(i));await flush();
 }
 stream.close();assert.equal((await slow).byteLength,5);
 const stalled=readCarFile('stall',100);await flush();
 stream.enqueue(Uint8Array.of(1));await flush();t.mock.timers.tick(101);
 await assert.rejects(stalled,{name:'AbortError'});
});
test('a stalled preview retries from the network and going back offline uses the held model',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const calls=[];let offline=false;
 t.mock.method(globalThis,'fetch',async(url,{signal})=>{
  const file=new URL(url).pathname.split('/').pop();calls.push(file);
  if(offline)throw Error('offline');
  if(calls.length===2)return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)));
  return new Response(await readFile(new URL(url)));
 });
 const preview=id=>loadRaceCoupes({cars:[id],keepParked:'coupe-c'});
 await preview('coupe-c');
 const stalled=preview('hatch-w');t.mock.timers.tick(12001);await assert.rejects(stalled,{name:'AbortError'});
 await preview('hatch-w');await preview('coupe-d');
 offline=true;await preview('coupe-c');
 assert.deepEqual(calls,['c-near.glb','hatch-w-near.glb','hatch-w-near.glb','d-near.glb']);
 await assert.rejects(preview('hatch-w'),/offline/);
 retainCars([]);
});
