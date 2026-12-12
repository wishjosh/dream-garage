import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ADVICE,LIGHT_HOLD,createBrakeLight,raceCue} from '../dist/race-advice.mjs';
const full=(player={},rest={})=>raceCue({player,...rest});
const cue=(...args)=>{const {text,brakeLight}=full(...args);return {text,brakeLight};};
test('a corner ahead lights the brake pedal and writes nothing on the road',()=>{
 assert.deepEqual(cue({},{advice:ADVICE.corner}),{text:'',brakeLight:true});
 assert.deepEqual(cue({},{cornerCue:'brake'}),{text:'',brakeLight:true});
 assert.deepEqual(cue({},{cornerCue:'kerb',advice:ADVICE.corner}),{text:'',brakeLight:false});
 assert.deepEqual(cue(),{text:'',brakeLight:false});
});
test('the light goes out once the driver brakes, drifts, reverses or leaves the race',()=>{
 for(const [player,rest] of [[{braking:true}],[{drifting:true}],[{},{reversing:true}],[{},{racing:false}]])assert.equal(cue(player,{advice:ADVICE.corner,...rest}).brakeLight,false);
});
test('only situations that need an explanation are written out',()=>{
 assert.equal(cue({missedRoute:true},{cornerCue:'brake'}).text,ADVICE.missedRoute);
 assert.equal(cue({missedRoute:true},{cornerCue:'brake'}).brakeLight,false);
 assert.equal(cue({reverseBlocked:true}).text,ADVICE.reverseBlocked);
 assert.equal(cue({},{advice:ADVICE.wrongWay}).text,ADVICE.wrongWay);
 assert.equal(cue({},{advice:'잔디 · 낮은 속도로 복귀'}).text,'');
 assert.equal(cue({braking:true}).text,'');assert.equal(cue({drifting:true}).text,'');assert.equal(cue({},{reversing:true}).text,'');
});
test('the light bridges short gaps between corners but braking puts it out at once',()=>{
 const light=createBrakeLight(),corner=full({},{advice:ADVICE.corner}),clear=full(),braking=full({braking:true},{advice:ADVICE.corner});
 assert.equal(light(clear,1),false);assert.equal(light(corner,2),true);
 assert.equal(light(clear,2+LIGHT_HOLD*.9),true);assert.equal(light(clear,2+LIGHT_HOLD*1.1),false);
 assert.equal(light(corner,4),true);assert.equal(light(braking,4.05),false);assert.equal(light(clear,4.1),false);
 light(corner,50);light(full({},{racing:false}),50);assert.equal(light(clear,0),false,'a new race starts unlit');
});
