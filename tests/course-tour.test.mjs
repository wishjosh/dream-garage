import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {RACE_COURSES,BOOST_COURSES,WORLD_TOUR,tourLine} from '../dist/race-courses.mjs';
import {CUPS} from '../dist/race-cups.mjs';
import {createQuality,topRatio,TOP_RATIO} from '../dist/render-quality.mjs';

const read=file=>readFile(new URL('../dist/'+file,import.meta.url),'utf8');
const ORDER=['오전','한낮','오후','해 질 녘','비 오는 밤'];

test('the courses are one world tour, raced from morning to night',()=>{
 assert.deepEqual(RACE_COURSES.map(c=>c.key),['tour','rhythm','circuit','braking','marina']);
 assert.deepEqual(RACE_COURSES.map(c=>WORLD_TOUR[c.key].leg),[1,2,3,4,5]);
 assert.deepEqual(RACE_COURSES.map(c=>WORLD_TOUR[c.key].time),ORDER);
 for(const c of [...RACE_COURSES,...BOOST_COURSES])assert.ok(WORLD_TOUR[c.key]?.place,c.key);
 assert.equal(tourLine('marina'),'투어 5 · 항구 도시 · 비 오는 밤');
 assert.equal(tourLine('park'),'연습장 · 드리프트 파크');
 // New cup calendars visit all cities without repeating any in one event.
 assert.equal(new Set(CUPS.slice(0,3).flatMap(c=>c.courses)).size,12);
 for(const cup of CUPS){
  assert.equal(new Set(cup.courses).size,cup.courses.length);
  assert.ok(cup.courses.every(key=>WORLD_TOUR[key].place));
 }
});

test('the Marina City text matches the rainy night it is raced in',async()=>{
 const plan=await read('marina-city/plan.mjs'),html=await read('index.html');
 assert.match(plan,/비 내리는 밤의 항구 도시/);assert.doesNotMatch(plan,/저녁 도심/);
 assert.doesNotMatch(html,/분위기 · 시험 중/);
});

test('every course uses one sharpness ladder that steps down early and comes back slowly',()=>{
 assert.equal(topRatio(3,844,390),TOP_RATIO);
 assert.equal(topRatio(1,1920,1080),1);
 assert.equal(topRatio(2,2560,1440),1.125);
 const q=createQuality(1.5);let now=0;
 const run=(ms,frames,racing=true)=>{for(let i=0;i<frames;i++)q.sample(ms,racing,now+=ms);};
 run(30,60);assert.equal(q.ratio,1.5,'a short slow patch changes nothing');
 run(30,40);assert.equal(q.ratio,1.25,'about 45 frames a second or slower steps down a quarter');
 run(30,95);assert.equal(q.ratio,1);
 run(30,200);assert.equal(q.ratio,1,'never below one pixel per point');
 run(16.7,300);assert.equal(q.ratio,1,'the level that just failed is not tried again at once');
 run(16.7,1500);assert.ok(q.ratio>1,'after half a minute smooth play steps back up');
 run(16.7,600);assert.equal(q.ratio,1.5);
 run(40,500,false);assert.equal(q.ratio,1.5,'menus and pauses do not count');
 q.setTop(1.25);assert.equal(q.ratio,1.25);
});

test('the old per-course sharpness rules are gone and the grid prepares everything',async()=>{
 const game=await read('game.mjs');
 assert.doesNotMatch(game,/coastalScreenRatio|coastalRaceLimit|poorFrames/);
 assert.match(game,/quality\.sample\(avgFrame,mode==='race',now\)/);
 assert.match(game,/function warmScene\(\)[\s\S]*renderer\.compile\(scene,camera\)[\s\S]*renderer\.initTexture/);
 assert.match(game,/updateCamera\(true\);warmScene\(\);persist\(\)/);
});

test('Marina City at night draws with one real light and fewer raindrops',async()=>{
 const rain=await read('marina-city/night-rain.mjs'),scene=await read('marina-city/scene.mjs');
 assert.doesNotMatch(rain,/PointLight/);
 assert.match(rain,/const drops=1100,/);
 assert.match(scene,/TOWER_STYLES=\[/);assert.match(scene,/shopFronts\(/);assert.match(scene,/yachts moored/);
 assert.match(scene,/uniform float time,shade,night/);
});

test('Speed Ring uses the lighter copies of its pit wall, fence and tyres',async()=>{
 const art=await read('studies/circuit-elevation/art.mjs');
 for(const file of ['barrier-study-low.gltf','modular_chainlink_fence-low.gltf','old_tyre-low.gltf'])assert.match(art,new RegExp(file.replace('.','\\.')));
 for(const [folder,name] of [['concrete_road_barrier','barrier-study'],['modular_chainlink_fence','modular_chainlink_fence'],['old_tyre','old_tyre']]){
  const g=JSON.parse(await read(`studies/circuit-elevation/assets/${folder}/${name}-low.gltf`));
  for(const image of g.images??[])await read(`studies/circuit-elevation/assets/${folder}/${image.uri}`);
  assert.match(g.asset.extras.derivative,/Decimate/);
 }
});
