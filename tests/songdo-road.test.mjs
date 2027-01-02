import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {cityCourses} from '../dist/cities/plan.mjs';
import {flatCircuitTurns} from '../dist/track-turns.mjs';
import {buildSongdoRoad} from '../dist/cities/songdo-road.mjs';

const track=cityCourses.find(course=>course.city==='songdo').create();
const scene=new T.Scene();
buildSongdoRoad(T,scene,track,new T.Texture(),new T.Texture(),flatCircuitTurns(track),()=>{},new T.Texture());

test('Songdo asphalt closes at the grid and follows the original contact height',()=>{
  const {position,uv,wear}=scene.getObjectByName('Songdo • racing surface').geometry.attributes;
  const n=track.frames.length;
  assert.equal(position.count,2*(n+1));
  for(const attr of [position,uv,wear])assert.ok(attr.array.every(Number.isFinite));
  for(let i=0;i<=n;i++){
    const f=track.frames[i%n];
    for(const j of [2*i,2*i+1]){
      assert.ok(Math.abs(position.getY(j)-f.y-.045)<.0001);
      assert.ok(Math.abs(Math.hypot(position.getX(j)-f.x,position.getZ(j)-f.z)-7.29)<.001);
    }
  }
  assert.deepEqual(position.array.slice(0,6),position.array.slice(-6));
});

test('Songdo verge sections share their boundaries at both detail levels',()=>{
  const sections=scene.children.filter(node=>node.isLOD);
  assert.ok(sections.length>1);
  let segments=0;
  for(const node of sections){
    const [near,far]=node.levels.map(level=>level.object.geometry);
    assert.equal(near.attributes.position,far.attributes.position);
    assert.ok(near.index.count>far.index.count);
    for(const geo of [near,far]){
      for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite));
      assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
    }
    // Seven strips on either side, two triangles per strip in the distance.
    segments+=far.index.count/(7*2*6);
  }
  assert.equal(segments,track.frames.length);
});
