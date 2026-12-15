import {MARINA_COURSE} from './marina-city/plan.mjs?v=course-guide-1';
import {CIRCUIT_COURSE} from './circuit-course.mjs?v=course-guide-1';
import {createCourse as createTour,COURSES as TOUR} from './studies/city-geometry/courses.mjs?v=course-guide-1';
import {COURSES,createCourse} from './studies/course-geometry/courses.mjs?v=course-guide-1';
import {createDriftPark} from './drift-park.mjs?v=boost-circuits-1';
import {raceRecordId} from './race-course-ids.mjs?v=boost-circuits-1';
const tour=TOUR[0];
function flatCircuit(create,name){
 return ()=>({...create(),name,waterAt:()=>false});
}
export const RACE_COURSES=Object.freeze([
 {key:'tour',id:'city-geometry-1',name:'클럽 서킷',shortName:'클럽 서킷',type:'경주장 · 입문',description:tour.description,focus:'여섯 코너에서 감속과 조향 연결',sectors:tour.sectors.map(([at,name,sign],index)=>({at,name:index===0?'출발 직선':name,sign})),create:flatCircuit(createTour,'클럽 서킷')},
 ...COURSES.filter(c=>c.id!=='speed').map(c=>({...c,key:c.id,id:'geometry-'+c.id+'-1',shortName:c.name,type:'경주장 · '+c.type,focus:c.tag,sectors:c.sectors.map(([at,name,sign])=>({at,name,sign})),create:flatCircuit(()=>createCourse(c.id),c.name)})),
 CIRCUIT_COURSE,
 MARINA_COURSE
]);
// Laid out for the boost race and raced only there.
const DRIFT_PARK={key:'park',id:'drift-park-1',name:'드리프트 파크',shortName:'드리프트 파크',type:'경주장 · 부스터형',description:'크게 도는 코너에서 드리프트로 부스터를 채우고, 이어지는 긴 직선에서 써요.',focus:'긴 코너에서 채우고 직선에서 쓰기',
 sectors:[[0,'출발 직선','DRIFT PARK'],[.08,'첫 큰 코너','FILL THE BOOST'],[.38,'긴 되돌이 코너','HOLD THE DRIFT'],[.55,'좌우 연결','CHANGE DIRECTION'],[.70,'긴 직선','USE THE BOOST'],[.85,'마지막 코너','LAST DRIFT']].map(([at,name,sign])=>({at,name,sign})),
 create:flatCircuit(createDriftPark,'드리프트 파크')};
export const BOOST_COURSES=Object.freeze([...RACE_COURSES.filter(c=>['tour','rhythm'].includes(c.key)),DRIFT_PARK]);
// Two ways to race. Each course keeps separate records for each of them.
export const RACE_STYLES=Object.freeze({
 normal:Object.freeze({name:'일반',courses:RACE_COURSES}),
 boost:Object.freeze({name:'부스터',courses:BOOST_COURSES}),
});
export const offersStyle=(key,style)=>Boolean(RACE_STYLES[style]?.courses.some(c=>c.key===key));
export const recordIdOf=(course,style)=>raceRecordId(course.id,style);
const aliases={'bayfront-long-1':'tour','beginner-speed-1':'circuit',speed:'circuit','geometry-speed-1':'circuit','beginner-rhythm-1':'rhythm','beginner-braking-1':'braking'};
export const raceCourse=key=>[...RACE_COURSES,DRIFT_PARK].find(c=>c.key===(aliases[key]||key)||c.id===key)||RACE_COURSES[0];
export function courseURL(href,key,{garage=true,screen}={}){const url=new URL(href);url.searchParams.set('course',raceCourse(key).key);if(garage)url.searchParams.set('garage','1');if(screen==='race')url.searchParams.set('screen','race');else url.searchParams.delete('screen');return url.href;}
