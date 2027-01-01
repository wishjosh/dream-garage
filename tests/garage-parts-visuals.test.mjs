import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CATALOG,DEFAULT_LOADOUT,itemById} from '../dist/garage-core.mjs';
import {ACTIVE_CARS,VEHICLES} from '../dist/race-coupes/catalog.mjs';
import {RACE_COURSES} from '../dist/race-courses.mjs';
import {makePartModel} from '../dist/studies/garage-mech/part-models.mjs';
import {partComparison} from '../dist/studies/garage-mech/part-comparison.mjs';
import {measurements} from '../dist/studies/garage-mech/part-measurements.mjs';

const bits=CATALOG.filter(({category})=>['engine','tires','brakes'].includes(category));
const save=(car,loadout={})=>({car,garage:{[car]:{...DEFAULT_LOADOUT,...loadout}}});

test('each gallery part is a detailed bounded mesh, with body paint on the two metal groups',()=>{
  for(const item of bits){
    const color=VEHICLES['coupe-c'].paint, model=makePartModel(item.id,color);
    let triangles=0, accents=0, draws=0;
    const maps=new Set();
    model.root.traverse(part=>{
      if(!part.isMesh)return;
      draws++;
      for(const attr of Object.values(part.geometry.attributes)){
        assert.ok(attr.array.every(Number.isFinite),item.id+' geometry');
      }
      if(part.material.map)maps.add(part.material.map);
      triangles+=(part.geometry.index?.count??part.geometry.attributes.position.count)/3;
      if(part.material.isMeshPhysicalMaterial){
        accents++;
        assert.equal('#'+part.material.color.getHexString(),color.toLowerCase());
      }
    });
    assert.ok(draws<=24,item.id+' draw calls '+draws);
    assert.ok(triangles>1000 && triangles<=20000,item.id+' '+triangles);
    assert.equal(accents>0,item.category!=='tires');
    let disposed=0;
    for(const map of maps)map.addEventListener('dispose',()=>disposed++);
    model.dispose();
    assert.equal(disposed,maps.size,item.id+' texture disposal');
  }
});

test('baked comparisons cover every legal build across all nine cars and five normal courses',()=>{
  const keys=['stock','sprint','gt'].flatMap(engine=>['stock','grip'].flatMap(tires=>['stock','sport'].map(brakes=>[engine,tires,brakes].join('/'))));
  assert.deepEqual(measurements.tracks,RACE_COURSES.map(course=>course.key));
  for(const car of ACTIVE_CARS){
    assert.deepEqual(Object.keys(measurements.cars[car]).sort(),keys.slice().sort());
    for(const row of Object.values(measurements.cars[car])){
      assert.ok(row.launch>0 && row.longSpeed>100 && row.stop>0 && row.cornerSpeed>0);
      assert.ok(row.rolling.some(x=>x>=measurements.straight));
      assert.ok(row.rolling.every((x,i,list)=>i===0||x>=list[i-1]));
      assert.ok(Math.abs(row.stopping.at(-1)-row.stop)<.006);
      assert.equal(row.laps.length,5);
      assert.ok(row.laps.every(lap=>lap?.[0]>0 && lap[1]<7.7));
    }
  }
});

test('comparison uses the installed package, changes only the preview category, and orders measured gains',()=>{
  for(const car of ACTIVE_CARS){
    const installed=save(car,{engine:'engine-sprint',tires:'tires-grip',brakes:'brakes-sport'});
    const unchanged=partComparison(installed,itemById('engine-sprint'));
    assert.equal(unchanged.same,true);
    assert.strictEqual(unchanged.before,unchanged.after);
    assert.deepEqual(unchanged.scores,[]);
    const downgrade=partComparison(installed,itemById('tires-stock'));
    assert.deepEqual(downgrade.after,measurements.cars[car]['sprint/stock/sport']);
    assert.match(downgrade.caption,/더 밀려요/);
    const gt=partComparison(installed,itemById('engine-gt'));
    assert.ok(gt.before.launch<gt.after.launch);
    assert.ok(gt.before.longSpeed<gt.after.longSpeed);
    assert.equal(gt.long,true);
    const sprint=partComparison(save(car,{engine:'engine-gt'}),itemById('engine-sprint'));
    assert.equal(sprint.long,false);
    assert.ok(sprint.after.launch<sprint.before.launch);
    assert.match(sprint.caption,/출발이 빨라요/);
    assert.ok(gt.scores.length<=2 && gt.scores.every((row,i,list)=>row.seconds>0 && (!i||row.seconds<=list[i-1].seconds)));
    const sport=partComparison(save(car),itemById('brakes-sport'));
    assert.ok(sport.after.stop<sport.before.stop);
  }
});
