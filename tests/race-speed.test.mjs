import test from 'node:test';
import assert from 'node:assert/strict';
import {RACE_CAR,steerGrip,vehicleConfig} from '../dist/race-handling.mjs';
import {createCar,stepCar,DT,CAR} from '../dist/handling-physics.mjs';

const run=(speed,input,until,vehicle=RACE_CAR)=>{
 const s=createCar(speed);let time=0;
 while(!until(s,time)&&time<60){stepCar(s,input,DT,{walls:false,vehicle});time+=DT;}
 return{time,s,distance:s.z+48};
};

test('the race car accelerates, tops out and brakes like a GT racer',()=>{
 const hundred=run(0,{throttle:1},s=>s.u>=100/3.6).time,twoHundred=run(0,{throttle:1},s=>s.u>=200/3.6).time;
 assert.ok(hundred>2.8&&hundred<4.5,'0-100 '+hundred);
 assert.ok(twoHundred>8&&twoHundred<13,'0-200 '+twoHundred);
 const top=run(0,{throttle:1},(s,t)=>t>55).s.u*3.6;
 assert.ok(top>245&&top<290,'top '+top);
 const stop=run(200,{brake:1},s=>s.u<.1).distance;
 assert.ok(stop>85&&stop<150,'200-0 '+stop);
});

test('wings add grip with speed, and leave the slower study car alone',()=>{
 const hold=u=>{const s=createCar(u*3.6);stepCar(s,{},DT,{walls:false,vehicle:RACE_CAR});return s.frontCapacity+s.rearCapacity;};
 assert.ok(hold(55)>hold(10)*1.2);
 assert.ok(steerGrip(RACE_CAR,55)>steerGrip(RACE_CAR,10));
 assert.ok(Math.abs(steerGrip(CAR,55)-8.5)<.02);
 assert.equal(vehicleConfig('coupe-d',{force:1.05}).engine,RACE_CAR.engine*1.05);
});
