import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {makeRacer,trackFrame} from '../dist/race-core.mjs';
import {LEVELS} from '../dist/opponent-difficulty.mjs';

test('the three difficulty settings change the driver at turn one and preserve player handling',()=>{
  const track=raceCourse('braking').create();
  const rigs=JSON.parse(readFileSync(new URL('../dist/assets/vehicle-rigs.json',import.meta.url)));
  const outputs=[];
  for(const difficulty of Object.keys(LEVELS)){
    const racers=[makeRacer(track),makeRacer(track,{id:'rival',s:7})];
    const race=new RacePhysics(track,racers,rigs,{difficulty});
    const frame=trackFrame(track,115);
    const driver=e=>{
      Object.assign(e.s,{x:frame.x,z:frame.z,heading:Math.atan2(frame.tx,frame.tz),u:19});
      return race.route(e);
    };
    outputs.push({player:driver(race.entries[0]),bot:driver(race.entries[1]),physical:race.entries.map(e=>({...e.config}))});
    race.dispose();
  }
  const [rookie,club,pro]=outputs;
  for(const result of [club,pro]){
    assert.deepEqual(result.player,rookie.player);
    assert.deepEqual(result.physical,rookie.physical);
  }
  assert(rookie.bot.brake>club.bot.brake);
  assert(pro.bot.throttle>club.bot.throttle);
});

for (const difficulty of Object.keys(LEVELS)) {
  test(difficulty+' sets a range of rival speeds in grid order on straights and corners', () => {
    const track=raceCourse('braking').create();
    const rigs=JSON.parse(readFileSync(new URL('../dist/assets/vehicle-rigs.json',import.meta.url)));
    const racers=[makeRacer(track), ...[0,1,2].map(i=>makeRacer(track,{id:'rival'+i,s:7+i*7}))];
    const race=new RacePhysics(track,racers,rigs,{difficulty});
    try {
      for (const [s,speed] of [[1450,LEVELS[difficulty].straight*.97],[115,Math.sqrt(LEVELS[difficulty].corner/.015)]]) {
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
