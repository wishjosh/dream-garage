import test from 'node:test';
import assert from 'node:assert/strict';
import {CITY_COURSES,offersStyle} from '../dist/race-courses.mjs';
import {regions,regionFor,cityStats,favorites,toggleStar,rememberCity,recentCity,atlas} from '../dist/studies/garage-mech/world-lobby.mjs';

test('six regions give every world circuit exactly one entry and two race styles',()=>{
 const cities=regions.flatMap(r=>r.slice(4).map(([key])=>key));
 assert.equal(new Set(regions.map(r=>r[0])).size,6);
 assert.ok(regions.every(r=>r.length===6));
 assert.deepEqual(cities.sort(),CITY_COURSES.map(c=>c.key).sort());
 for(const course of CITY_COURSES){
  assert.ok(regionFor(course.key));
  for(const style of ['normal','boost'])assert.ok(offersStyle(course.key,style));
  const {km,rise,turns,profile}=cityStats(course.key),track=course.create(),heights=track.frames.map(f=>f.y);
  assert.equal(km,(track.length/1000).toFixed(2));
  assert.equal(rise,(Math.max(...heights)-Math.min(...heights)).toFixed(1));
  assert.ok(turns>0&&Number.isInteger(turns));
  assert.equal(profile.split(' ').length,121);
  assert.doesNotMatch(profile,/NaN|Infinity/);
 }
});

test('recent city and race style survive practice, and a favorite shortcut is not duplicated',t=>{
 const store=new Map([['dream-garage:world:stars','["vegas","vegas","park"]']]);
 const initial=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 t.after(()=>{if(initial)Object.defineProperty(globalThis,'localStorage',initial);else delete globalThis.localStorage});
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>store.get(key),setItem:(k,v)=>store.set(k,v)}});
 assert.deepEqual(favorites(),['vegas']);
 assert.equal(toggleStar('park'),false);
 toggleStar('queenstown');rememberCity('queenstown','boost');rememberCity('park','normal');
 assert.deepEqual(recentCity(),{key:'queenstown',style:'boost'});
 assert.equal(atlas('').match(/data-value="queenstown"/g).length,1);
 toggleStar('vegas');assert.deepEqual(favorites(),['queenstown']);
 store.set('dream-garage:world:stars','[');assert.deepEqual(favorites(),[]);
 Object.defineProperty(globalThis,'localStorage',{get(){throw Error('unavailable')}});
 assert.equal(toggleStar('vegas'),false);assert.equal(recentCity(),null);
});
