import {readSnapshot,SAVE_KEY} from '../dist/save-transfer.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {cityCourses} from '../dist/cities/plan.mjs';
import {COURSE_IDS} from '../dist/race-course-ids.mjs';
import {CUPS} from '../dist/race-cups.mjs';
import {raceCourse,offersStyle} from '../dist/race-courses.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';

test('cities run in both series and retain separate record slots',()=>{
 assert.equal(cityCourses.length,11);
 assert.equal(new Set(COURSE_IDS).size,COURSE_IDS.length);
 const garage=readCoupeGarage(normalizeSave(null));
 for(const c of cityCourses){
  assert.equal(raceCourse(c.id).key,c.key);
  assert.ok(offersStyle(c.key,'normal')&&offersStyle(c.key,'boost'));
  assert.ok(CUPS.some(cup=>cup.courses.includes(c.key)));
 }
 const ids=['songdo-1','songdoBay-city-1','boost:songdoBay-city-1','queenstown-1','boost:queenstown-1',...cityCourses.flatMap(c=>[c.id,'boost:'+c.id])];
 garage.courseBest=Object.fromEntries(ids.map((id,i)=>[id,{'coupe-c':124+i}]));
 const raw=JSON.stringify(packCoupeGarage(garage));
 const restored=readCoupeGarage(readSnapshot({getItem:k=>k===SAVE_KEY?raw:null}).save);
 for(const [i,id] of ids.entries())assert.equal(restored.courseBest[id]?.['coupe-c'],124+i,id);
});

for(const course of cityCourses)test(course.key+' has a continuous road and a finite landscape',async()=>{
 const t=course.create(),{frames}=t,layer=await t.landscape();
 assert.ok(t.length>2200&&t.peak-t.low>3);
 assert.ok(layer.radii.length===layer.relief.length&&layer.relief.flat().every(Number.isFinite));
 for(let i=0;i<frames.length;i++){
  const f=frames[i],g=frames[(i+1)%frames.length],s=Math.hypot(f.x-g.x,f.z-g.z);
  assert.ok(s>1.7&&s<2.3);
  assert.ok(Math.abs(f.y-g.y)<.10*s);
  assert.ok(Math.abs(t.height(f.x,f.z)-f.y)<.001);
  for(const lat of [-7,7])assert.ok(Math.abs(t.height(f.x+lat*f.rx,f.z+lat*f.rz)-f.y)<.05);
 }
});
