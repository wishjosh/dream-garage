// Drive a copy until finish. Leaving the race or restarting discards only that copy.
import {createCondition,addDistance,addHit,pace} from './car-condition.mjs?v=speed-ring-verge-1';

const PRESETS={
 new:{},half:{wear:.5},full:{wear:1},
 light:{wear:.25,damage:{front:.30,rear:.30,left:.34,right:.26}},
 heavy:{wear:.45,damage:{front:.92,rear:.80,left:.90,right:.58},lost:['mirrorL','splitter']},
 wreck:{wear:.7,damage:{front:1,rear:1,left:1,right:1},lost:['mirrorL','mirrorR','splitter','wing']},
};
// ?qa=1&wear=new|half|full|light|heavy|wreck, or five numbers: wear,front,rear,left,right.
// &wear-rate=9 drives nine races' worth of distance into one.
export function readWearQuery(params){
 const text=params.get('wear');
 if(params.get('qa')!=='1'||text===null)return null;
 const [wear,front,rear,left,right]=text.split(',').map(Number);
 const start=PRESETS[text]??(Number.isFinite(wear)?{wear,damage:{front,rear,left,right}}:{});
 const rate=Number(params.get('wear-rate'));
 return {start,rate:rate>0?Math.min(rate,100):1};
}

// Dried earth of each course, in the hue of its verge.
const SOIL={tour:'#5b3a1d',rhythm:'#54402a',circuit:'#7d3a17',braking:'#775129',park:'#74421a',marina:'#4a3a2c'};
export const soilOf=course=>SOIL[course]??'#5b3a1d';

export function createCarWear({start={},rate=1,read}={}){
 const cars=new Map();
 let racing=null;
 const of=car=>{
  if(racing?.car===car)return racing.condition;
  if(read)return read(car);
  if(!cars.has(car))cars.set(car,createCondition(start));
  return cars.get(car);
 };
 function slow(){
  const {entry,base,condition}=racing,{force,maxSpeed}=pace(condition);
  entry.config.engine=base.engine*force;entry.config.maxSpeed=base.maxSpeed*maxSpeed;
 }
 return {of,
  dress:(car,look,course)=>({...look,condition:of(car),soil:soilOf(course)}),
  begin(car,entry,look,wing=true){
   const condition=read?createCondition(read(car)):of(car);
   racing={car,condition,entry,look,wing,base:{engine:entry.config.engine,maxSpeed:entry.config.maxSpeed}};slow();
  },
  step(dt,racer,hits){
   if(!racing)return;
   addDistance(racing.condition,Math.abs(racer.speed||0)*dt*rate);
   for(const hit of hits)if(hit.id===racer.id&&hit.kind!=='scrape'){
    for(const piece of addHit(racing.condition,hit,racer.heading)){
     if(piece==='wing'&&!racing.wing)racing.condition.lost=racing.condition.lost.filter(id=>id!==piece);
     else racing.look?.tear(piece,racer);
    }
    slow();
   }
  },
  show(dt){racing?.look?.update(dt,racing.condition);},
  end(){racing=null;},
  snapshot:()=>({cars:Object.fromEntries((read&&racing?[[racing.car,racing.condition]]:[...cars]).map(([id,c])=>[id,structuredClone(c)])),rate,pace:racing&&pace(racing.condition)}),
 };
}
