import {writeFile} from 'node:fs/promises';
import {ACTIVE_CARS,tournamentOf} from '../dist/race-coupes/catalog.mjs?v=garage-closeup-1';
import {CATALOG,DEFAULT_LOADOUT,tuning} from '../dist/garage-core.mjs?v=garage-closeup-1';
import {RACE_COURSES} from '../dist/race-courses.mjs?v=garage-closeup-1';
import {vehicleConfig,steerGrip} from '../dist/race-handling.mjs?v=garage-closeup-1';
import {CORNER,createCar,stepCar,cornerPoint,nearestCorner,DT,clamp} from '../dist/handling-physics.mjs?v=shift-spark-1';
import {trackFrame,angleDelta,mod} from '../dist/race-core.mjs';

const GROUPS = ['engine','tires','brakes'];
const STRAIGHT = 700;
const CORNER_SPEED = 88;
const CORNER_ENTRY = -10;
const TURN_ARC = CORNER.radius*Math.PI/2;
const STOP = .1; // 0.36 km/h: smooth braking otherwise approaches zero asymptotically.
const round = (value,digits=3) => Number(value.toFixed(digits));
const position = s => [round(s.x,2),round(s.z,2),round(s.heading)];
const holdSpeed = (speed,target) => {
  const error=target-speed;
  return {throttle:clamp(.13+.95*error,0,1),brake:clamp(-.80*error,0,1)};
};
const steering = (s,target,look,c) =>
  clamp(Math.atan(2*(c.a+c.b)*Math.sin(angleDelta(Math.atan2(target.x-s.x,target.z-s.z),s.heading))/look)/c.maxSteer,-1,1);

function straight(vehicle,factor) {
  const s=createCar(0), sample=[];
  s.z=0;
  let hundred,speed;
  for(let i=0;i<=3600;i++){
    if(i%12===0)sample.push(round(s.z,2));
    if(hundred===undefined && s.u>=100*factor/3.6)hundred=s.time*factor;
    if(speed===undefined && s.z>=STRAIGHT)speed=s.u*3.6/factor;
    if(speed!==undefined && s.time>22)break;
    stepCar(s,{throttle:1},DT,{vehicle,walls:false});
  }
  if(!hundred||!speed)throw new Error('Straight result missing');
  return [round(hundred),round(speed),sample];
}

function brake(vehicle,factor) {
  const s=createCar(100*factor), sample=[];
  s.z=0;
  let stoppingDistance;
  for(let i=0;i<=420;i++){
    if(i%12===0)sample.push(round(s.z,2));
    if(s.u<=STOP)stoppingDistance??=s.z;
    if(stoppingDistance===undefined)stepCar(s,{brake:1},DT,{vehicle,walls:false});
  }
  if(!stoppingDistance)throw new Error('Brake result missing');
  return [round(stoppingDistance),sample];
}

function corner(vehicle, kmh, factor, trace=false) {
  const s=createCar(kmh*factor);
  s.z=CORNER_ENTRY;
  const sample=[];
  let maxError=0,completed=false;
  for(let i=0;i<=900;i++){
    const at=nearestCorner(s.x,s.z);
    if(trace && i%12===0)sample.push(position(s));
    if(at.s>=0 && at.s<TURN_ARC)maxError=Math.max(maxError,Math.abs(at.lateral));
    if(at.s>=TURN_ARC)completed=true;
    if(!trace && completed || trace && i===360)break;
    const look=6+s.u*.23,target=cornerPoint(at.s+look);
    stepCar(s,{...holdSpeed(s.u,kmh*factor/3.6),steer:steering(s,target,look,vehicle)},DT,{vehicle,walls:false});
  }
  return {sample,completed,maxError};
}

function cornerLimit(vehicle,factor) {
  let low=35,high=130;
  for(let i=0;i<10;i++){
    const speed=(low+high)/2, result=corner(vehicle,speed,factor);
    if(result.completed && result.maxError<=1.25)low=speed;
    else high=speed;
  }
  return round(low);
}

// Keep the projection local to where the driver is. It prevents a nearby return leg
// from being counted as progress and avoids a whole-track scan at each 120 Hz step.
function project(track,s,x,z) {
  const {frames,length}=track,count=frames.length,unit=length/count;
  const begin=Math.floor(s/unit)-8,end=begin+17;
  let best=Infinity,result=s;
  for(let i=begin;i<=end;i++){
    const a=frames[mod(i,count)],b=frames[mod(i+1,count)],dx=b.x-a.x,dz=b.z-a.z;
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const gap=(a.x+t*dx-x)**2+(a.z+t*dz-z)**2;
    if(gap<best){best=gap;result=(i+t)*unit;}
  }
  return {s:result,error:Math.sqrt(best)};
}

function runLap(track,c,decel,car) {
  const start=trackFrame(track,0),s=createCar(0);
  Object.assign(s,{x:start.x,z:start.z,heading:Math.atan2(start.tx,start.tz)});
  let progress=0,maxError=0,targetSpeed=0;
  const lapFactor=tournamentOf(car).lapFactor;
  const curvature=Array.from({length:Math.ceil(track.length/4)},(_,i)=>{
    const a=trackFrame(track,i*4-5),b=trackFrame(track,i*4+5);
    return Math.max(.0001,Math.abs(angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz)))/10);
  });
  for(let i=0;i<26400;i++){
    const near=project(track,progress,s.x,s.z);
    progress=near.s;
    maxError=Math.max(maxError,near.error);
    if(near.error>7.7)return null;
    if(progress>=track.length)return [round(s.time*lapFactor),round(maxError,2)];
    if(i%8===0){
      targetSpeed=85;
      for(let d=4;d<=220;d+=8){
        const k=curvature[Math.min(curvature.length-1,Math.floor(mod(progress+d,track.length)/4))];
        const speed=Math.sqrt(.57*steerGrip(c,s.u)/k);
        const room=Math.max(0,d-s.u*.24-6);
        targetSpeed=Math.min(targetSpeed,Math.sqrt(speed*speed+2*decel*.70*room));
      }
    }
    const look=5+s.u*.37,target=trackFrame(track,progress+look);
    stepCar(s,{...holdSpeed(s.u,targetSpeed),steer:steering(s,target,look,c)},DT,{vehicle:c,walls:false});
  }
  return null;
}

const tracks=RACE_COURSES.map(course=>[course.key,course.create()]);
const options=GROUPS.map(group=>CATALOG.filter(item=>item.category===group).map(item=>item.id));
for (const gears of ['on','off']) {
  const data={straight:STRAIGHT,corner:CORNER_SPEED,step:.1,tracks:tracks.map(([key])=>key),cars:{}};
  for(const car of ACTIVE_CARS){
    const rows=data.cars[car]={}, factor=tournamentOf(car).lapFactor;
    for(const engine of options[0])for(const tires of options[1])for(const brakes of options[2]){
      const garage={[car]:{...DEFAULT_LOADOUT,engine,tires,brakes}};
      const c=vehicleConfig(car,tuning({garage},car));
      if(gears==='off')c.gearbox=null;
      const [launch,longSpeed,rolling]=straight(c,factor),[stop,stopping]=brake(c,factor);
      const turning=corner(c,CORNER_SPEED,factor,true);
      const laps=tracks.map(([,track])=>runLap(track,c,(100*factor/3.6)**2/(2*stop),car));
      const key=GROUPS.map(group=>garage[car][group].split('-')[1]).join('/');
      rows[key]={launch,longSpeed,stop,cornerSpeed:cornerLimit(c,factor),cornerError:round(turning.maxError,2),
        rolling,stopping,turning:turning.sample,laps};
      if(laps.some(lap=>!lap))console.log(gears,car,key,JSON.stringify(laps));
    }
  }
  const name=gears==='on'?'part-measurements.mjs':'part-measurements-no-gears.mjs';
  await writeFile(new URL('../dist/studies/garage-mech/'+name,import.meta.url),
    '// Generated by scripts/measure-garage-parts.mjs using the shipped tyre and gearbox integration.\nexport const measurements='+JSON.stringify(data)+';\n');
  console.log('Measured',ACTIVE_CARS.length,'cars ×',options.reduce((count,list)=>count*list.length,1),'builds ×',tracks.length,'courses, gear simulation',gears);
}
