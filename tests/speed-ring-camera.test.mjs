import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as T from '../dist/vendor/three.module.js';
import {createCircuitCourse, CIRCUIT_LAYOUT} from '../dist/circuit-course.mjs';
import {makeRacer,trackFrame} from '../dist/race-core.mjs';
import {canyonRocks} from '../dist/studies/circuit-elevation/canyon-plan.mjs';
import {createCanyonChase} from '../dist/studies/circuit-elevation/canyon-chase.mjs';
import {RacePhysics} from '../dist/studies/circuit-elevation/physics.mjs';

const track=createCircuitCourse();
const rigs=JSON.parse(readFileSync(new URL('./fixtures/vehicle-rigs.json',import.meta.url),'utf8'));

for(const [name,station] of [['nearby boulder',1100.25],['rock beyond the old collision range',1905]]){
  test('a car cannot drive through a '+name,()=>{
    const rock=canyonRocks(track).find(r=>r.s===station);
    const frame=trackFrame(track,station);
    const x=frame.rx*rock.side,z=frame.rz*rock.side;
    const physics=new RacePhysics(track,[makeRacer(track,{car:'tavaculo'})],rigs,{...CIRCUIT_LAYOUT,canyon:true,autoRecovery:false});
    try{
      const player=physics.entries[0];
      const approach=rock.d/2+5;
      Object.assign(player.s,{x:rock.x-x*approach,z:rock.z-z*approach,heading:Math.atan2(x,z),u:12,v:0,yawRate:0});
      physics.placeBody(player);
      physics.sync(player,false);
      const solid=physics.world.bodies.find(body=>body.rock===rock.name&&body.position.x===rock.x&&body.position.z===rock.z);
      assert.ok(solid,name);
      let hits=0,furthest=-Infinity;
      for(let i=0;i<108;i++){
        physics.step(1/60,{throttle:1},false);
        hits+=physics.world.contacts.filter(c=>(c.bi===player.body&&c.bj===solid)||(c.bj===player.body&&c.bi===solid)).length;
        furthest=Math.max(furthest,(player.s.x-rock.x)*x+(player.s.z-rock.z)*z);
      }
      assert.ok(hits>0,'must contact the rendered rock’s collider');
      assert.ok(furthest<-1,'car went through the rock: '+furthest);
    }finally{physics.dispose();}
  });
}

test('the chase keeps its orientation near the edge and recovers normal distance after driving back',()=>{
  const f=trackFrame(track,1105);
  const pose=lateral=>({x:f.x+f.rx*lateral,y:0,z:f.z+f.rz*lateral,s:f.s});
  const camera=new T.PerspectiveCamera(62,.49,.12,400);
  const group=new T.Group();
  const rock=new T.Mesh(new T.BoxGeometry(2.4,3,2.4),new T.MeshBasicMaterial({side:T.DoubleSide}));
  const deep=pose(-23);
  rock.userData.poses=[new T.Matrix4().makeTranslation(deep.x-f.tx*4,1.2,deep.z-f.tz*4)];
  group.add(rock);
  const chase=createCanyonChase({track,groundHeight:()=>0,rockGroup:group});

  function render(player){
    camera.position.set(player.x-f.tx*8,2.65,player.z-f.tz*8);
    camera.lookAt(new T.Vector3(player.x+f.tx*6,.84,player.z+f.tz*6));
    const position=camera.position.clone(),rotation=camera.quaternion.toArray();
    chase.follow(camera,player,{dt:1/60,snap:false});
    assert.deepEqual(camera.quaternion.toArray(),rotation);
    assert.equal(camera.fov,62);
    return camera.position.distanceTo(position);
  }
  for(let i=0;i<90;i++){
    assert.equal(render(pose(-9)),0);
    assert.equal(chase.guide,null);
  }
  assert.ok(render(deep)>2,'camera should move closer before entering the rock');
  assert.ok(render(pose(0))>0,'the camera should ease out after the rock clears');
  for(let i=0;i<24;i++)render(pose(0));
  assert.equal(render(pose(0)),0,'normal distance must return without a reset');
  assert.equal(chase.guide,null);
});
