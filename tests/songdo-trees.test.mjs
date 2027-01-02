import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {cityCourses} from '../dist/cities/plan.mjs';
import {plantSongdo,songdoPlanting} from '../dist/cities/songdo-trees.mjs';

const track=cityCourses.find(c=>c.city==='songdo').create();
await track.landscape();
const onlySidewalk={clear:()=>false};

test('Songdo street trees keep both bridges and major landmark approaches clear',()=>{
 const row=()=>{
  const poses=[];
  songdoPlanting(track,onlySidewalk,(...args)=>poses.push(args));
  return poses;
 };
 const trees=row();
 assert.deepEqual(row(),trees);
 assert.ok(trees.length>120);
 for(const [x,y,z,h,s,near] of trees){
  assert.ok(near&&!track.waterAt(x,z));
  const f=track.frames[Math.floor(s/track.length*track.frames.length)];
  assert.ok(Math.abs(Math.hypot(x-f.x,z-f.z)-11.48)<.001);
  for(const [a,b] of [[1000,1220],[1310,1430],[2100,2420],[2825,2920],[3050,3200]]){
   assert.ok(s<a||s>b);
  }
 }
});

test('Songdo branches and shrubs share a cutout map and use the cached sun shadows',()=>{
 const scene=new T.Scene(),map=new T.Texture();
 plantSongdo(T,scene,track,onlySidewalk,[[23,12,2,9,1,0]],map);
 assert.ok(scene.children.length>0&&scene.children.length<=8);
 for(const {geometry:g,material,castShadow} of scene.children){
  assert.ok(castShadow&&material.alphaTest>0);
  assert.equal(material.map,map);
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
  const {uv,position}=g.attributes;
  assert.equal(uv.count,position.count);
  assert.ok(g.index.array.every(i=>i<position.count));
  assert.ok(uv.array.every(v=>v>=0&&v<=1));
 }
});
