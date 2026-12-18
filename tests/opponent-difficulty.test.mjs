import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {raceCourse,RACE_COURSES} from '../dist/race-courses.mjs';
import {makeRacer,trackFrame} from '../dist/race-core.mjs';
import {LEVELS,readDifficulty,rememberDifficulty} from '../dist/opponent-difficulty.mjs';
import {normalizeSave,tuning} from '../dist/garage-core.mjs';

test('the difficulty settings change the driver at turn one and preserve player handling',()=>{
  const track=raceCourse('braking').create();
  const rigs=JSON.parse(readFileSync(new URL('./fixtures/vehicle-rigs.json',import.meta.url)));
  const outputs=[];
  for(const difficulty of Object.keys(LEVELS)){
    const racers=[makeRacer(track),makeRacer(track,{id:'rival',s:7})];
    const race=new RacePhysics(track,racers,rigs,{difficulty});
    const frame=trackFrame(track,115);
    const driver=e=>{
      Object.assign(e.s,{x:frame.x,z:frame.z,heading:Math.atan2(frame.tx,frame.tz),u:21});
      return race.route(e);
    };
    outputs.push({player:driver(race.entries[0]),bot:driver(race.entries[1]),physical:race.entries.map(e=>({...e.config}))});
    race.dispose();
  }
  const [rookie,club,pro,master]=outputs;
  assert.deepEqual(master.player,pro.player);
  assert.deepEqual(master.physical[0],pro.physical[0]);
  for(const result of [club,pro]){
    assert.deepEqual(result.player,rookie.player);
    assert.deepEqual(result.physical,rookie.physical);
  }
  assert(rookie.bot.brake>club.bot.brake);
  assert(pro.bot.throttle>club.bot.throttle);
});

test('master follows pro, uses the existing preference and defaults unknown values to club',t=>{
  const data=new Map(), key='dream-garage:opponent-difficulty:v1';
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)
  }});
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;});
  assert.deepEqual(Object.keys(LEVELS),['rookie','club','pro','master']);
  rememberDifficulty('master');
  assert.equal(data.get(key),'master');
  assert.equal(readDifficulty(),'master');
  rememberDifficulty('constructor');
  assert.equal(readDifficulty(),'master');
  data.set(key,'future');
  assert.equal(readDifficulty(),'club');
});

test('pro keeps its leader but leaves room for places in the middle of the field',()=>{
  const {club,pro,master}=LEVELS;
  assert.equal(pro.gridPace.at(-1),1);
  assert.deepEqual([pro.straight,pro.corner],[64,11.2]);
  // The slowest pro rival runs behind the quickest club rival, and still ahead of the slowest one.
  const slowest=level=>level.gridPace[0]*Math.sqrt(level.corner);
  assert.ok(slowest(pro)<Math.sqrt(club.corner));
  assert.ok(slowest(pro)>slowest(club));
  assert.ok(slowest(master)>slowest(pro));
});

test('master opponents use exactly the player GT kit and physically attainable speed targets',()=>{
  const track=raceCourse('tour').create();
  const rigs=JSON.parse(readFileSync(new URL('./fixtures/vehicle-rigs.json',import.meta.url)));
  for(const car of ['tavaculo','f2002']){
    const parts={engine:'engine-gt',tires:'tires-grip',brakes:'brakes-sport'};
    const save=normalizeSave({version:1,owned:Object.values(parts),garage:{[car]:parts}});
    const racers=[makeRacer(track,{car}),makeRacer(track,{id:'bot0',car,s:7})];
    const race=new RacePhysics(track,racers,rigs,{difficulty:'master',playerTuning:tuning(save,car)});
    try {
      const [player,rival]=race.entries;
      assert.deepEqual(rival.config,player.config);
      // Only the shared race car is raced; the open-wheeler remains for old saves.
      if(car==='tavaculo')for(const course of RACE_COURSES){
        const profile={...LEVELS.master,...LEVELS.master.courses[course.id]};
        assert.ok(profile.straight<=rival.config.maxSpeed,course.key);
        assert.ok(profile.corner<=9.81*Math.min(rival.config.frontMu,rival.config.rearMu),course.key);
      }
      assert.ok(LEVELS.master.deceleration<=rival.config.brake/rival.config.mass);
      Object.assign(rival.s,{u:Math.max(rival.config.maxSpeed,LEVELS.master.straight+1)});
      const command=race.route(rival);
      assert.equal(command.throttle,0);
      assert.ok(command.brake>=0&&command.brake<=1);
    } finally {race.dispose();}
  }
});

test('master drivers yield to occupied road without a boost when the player is far ahead',()=>{
  const track=raceCourse('tour').create();
  const rigs=JSON.parse(readFileSync(new URL('./fixtures/vehicle-rigs.json',import.meta.url)));
  const race=new RacePhysics(track,[makeRacer(track),makeRacer(track,{id:'bot0',s:7})],rigs,{difficulty:'master'});
  try {
    const [player,bot]=race.entries;
    const frame=trackFrame(track,7);
    bot.s.u=20;
    const unobstructed=race.route(bot);
    Object.assign(player.s,{x:bot.s.x+frame.tx*8,z:bot.s.z+frame.tz*8});
    assert.ok(race.route(bot).brake>unobstructed.brake);
    Object.assign(player.s,{x:bot.s.x+frame.tx*140,z:bot.s.z+frame.tz*140});
    assert.deepEqual(race.route(bot),unobstructed);
  } finally {race.dispose();}
});

for (const difficulty of Object.keys(LEVELS)) {
  test(difficulty+' sets a range of rival speeds in grid order on straights and corners', () => {
    const track=raceCourse('braking').create();
    const rigs=JSON.parse(readFileSync(new URL('./fixtures/vehicle-rigs.json',import.meta.url)));
    const racers=[makeRacer(track), ...[0,1,2].map(i=>makeRacer(track,{id:'rival'+i,s:7+i*7}))];
    const race=new RacePhysics(track,racers,rigs,{difficulty});
    try {
      for (const [s,speed] of [[1450,LEVELS[difficulty].straight*.93],[115,Math.sqrt(LEVELS[difficulty].corner/.015)]]) {
        const frame=trackFrame(track,s);
        const commands=race.entries.slice(1).map(entry=>{
          Object.assign(entry.s,{x:frame.x,z:frame.z,heading:Math.atan2(frame.tx,frame.tz),u:speed});
          const {throttle,brake}=race.route(entry);
          return throttle-brake;
        });
        assert.ok(commands[0]<commands[1] && commands[1]<=commands[2],commands.join(', '));
      }
    } finally {
      race.dispose();
    }
  });
}
