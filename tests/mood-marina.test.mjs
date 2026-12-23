import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readPreference,rememberPreference} from '../dist/drive-preferences.mjs';
import {panoramaSwap} from '../dist/course-panorama.mjs';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');

test('Marina City starts on the rainy night and remembers the daytime choice',()=>{
 const stored=new Map();
 globalThis.localStorage={getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,String(value))};
 try{
  assert.equal(readPreference('mood'),'night');
  rememberPreference('mood','day');
  assert.equal(readPreference('mood'),'day');
  rememberPreference('mood','snow');
  assert.equal(readPreference('mood'),'day');
 }finally{delete globalThis.localStorage;}
});

test('the pause panel offers both kinds of weather, and only Marina City builds the night',()=>{
 const page=read('index.html'),choice=page.match(/<select id="mood-weather"[^>]*>(.*?)<\/select>/s)[1];
 assert.deepEqual([...choice.matchAll(/value="(\w+)"/g)].map(match=>match[1]),['night','day']);
 assert.match(page,/<div class="set-group" id="mood-group" hidden>/);
 assert.match(read('marina-city/scene.mjs'),/return\{mood,/);
 assert.doesNotMatch(read('marina-city/scene.mjs'),/location.search|\bsketch\b/);
 assert.match(read('marina-city/scene.mjs'),/roadside=await buildCity\(/);
 for(const other of ['flat-circuit-scene.mjs','drift-park.mjs'])assert.doesNotMatch(read(other),/night-rain/);
});

test('panorama swaps retain the current pair, obey the last choice, and release both stale and replaced maps',async()=>{
 const pending=[],disposed=[];
 const pair=key=>[key+' image',key+' band'].map(id=>({dispose:()=>disposed.push(id)}));
 let current='night',maps=pair(current);
 const choose=panoramaSwap(spec=>new Promise((resolve,reject)=>pending.push({spec,resolve,reject})),(next,spec)=>{
  maps.forEach(map=>map.dispose());maps=next;current=spec;
 },current);
 const first=choose('day');
 await Promise.resolve();
 assert.equal(current,'night');
 assert.equal(await choose('night'),true);
 pending[0].resolve(pair('stale'));
 assert.equal(await first,false);
 assert.equal(current,'night');
 const failed=choose('day');
 await Promise.resolve();
 pending[1].reject(Error('missing band'));
 assert.equal(await failed,false);
 assert.deepEqual(disposed,['stale image','stale band']);
 const day=choose('day');
 assert.equal(choose('day'),day);
 await Promise.resolve();
 pending[2].resolve(pair('day'));
 assert.equal(await day,true);
 assert.equal(current,'day');
 assert.deepEqual(disposed,['stale image','stale band','night image','night band']);
});

test('reflections are drawn after the ground and before whatever stands on it',()=>{
 const night=read('marina-city/night-rain.mjs');
 const ground=Number(night.match(/GROUND_ORDER=(-?\d+)/)[1]),image=Number(night.match(/IMAGE_ORDER=(-?\d+)/)[1]);
 assert.ok(ground<image&&image<0);
});
