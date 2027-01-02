import {cityCourses,cityTour} from './cities/plan.mjs?v=songdo-garden-1';
import {QUEENSTOWN} from './queenstown/plan.mjs?v=songdo-garden-1';
import {SONGDO} from './songdo/plan.mjs?v=songdo-1';
import {ASSET_VERSION} from './race-coupes/catalog.mjs?v=songdo-garden-1';
import {MARINA_COURSE} from './marina-city/plan.mjs?v=overhaul-2';
import {CIRCUIT_COURSE} from './circuit-course.mjs?v=marina-cups-1';
import {createCourse as createTour,COURSES as TOUR} from './studies/city-geometry/courses.mjs?v=course-guide-1';
import {COURSES,createCourse} from './studies/course-geometry/courses.mjs?v=course-guide-1';
import {createDriftPark} from './drift-park.mjs?v=boost-circuits-1';
import {raceRecordId} from './race-course-ids.mjs?v=songdo-garden-1';
const tour=TOUR[0];
function flatCircuit(create,name){
 return ()=>({...create(),name,waterAt:()=>false});
}
// The courses are one world tour, raced from morning to night. `leg` is the order of the tour, `place` the
// photographed place each course looks out on and `time` the light it is raced in. Drift Park is a side trip.
export const WORLD_TOUR=Object.freeze({
 ...cityTour,
 queenstown:{leg:0,place:'뉴질랜드 퀸스타운',time:'오후'},
 songdo:{leg:0,place:'인천 송도',time:'오후'},
 tour:{leg:1,place:'네덜란드 들판',time:'오전'},
 rhythm:{leg:2,place:'알프스 골짜기',time:'한낮'},
 circuit:{leg:3,place:'남아프리카 사막',time:'오후'},
 braking:{leg:4,place:'케이프 해안',time:'해 질 녘'},
 marina:{leg:5,place:'항구 도시',time:'비 오는 밤'},
 park:{leg:0,place:'드라켄즈버그 초원',time:'노을'},
});
export const tourLine=key=>{if(PRACTICE[key])return '연습장 · '+PRACTICE[key].name;const t=WORLD_TOUR[key];return t?(t.leg?'투어 '+t.leg:'번외')+' · '+t.place+' · '+t.time:'';};
const byLeg=courses=>[...courses].sort((a,b)=>WORLD_TOUR[a.key].leg-WORLD_TOUR[b.key].leg);
export const RACE_COURSES=Object.freeze(byLeg([
 {key:'tour',id:'city-geometry-1',name:'클럽 서킷',shortName:'클럽 서킷',type:'경주장 · 입문',description:tour.description,focus:'여섯 코너에서 감속과 조향 연결',sectors:tour.sectors.map(([at,name,sign],index)=>({at,name:index===0?'출발 직선':name,sign})),create:flatCircuit(createTour,'클럽 서킷')},
 ...COURSES.filter(c=>c.id!=='speed').map(c=>({...c,key:c.id,id:'geometry-'+c.id+'-1',shortName:c.name,type:'경주장 · '+c.type,focus:c.tag,sectors:c.sectors.map(([at,name,sign])=>({at,name,sign})),create:flatCircuit(()=>createCourse(c.id),c.name)})),
 CIRCUIT_COURSE,
 MARINA_COURSE
]));
// Laid out for the boost race and raced only there.
const DRIFT_PARK={key:'park',id:'drift-park-1',name:'드리프트 파크',shortName:'드리프트 파크',type:'경주장 · 드리프트형',description:'크게 도는 코너에서 드리프트로 부스터를 채우고, 이어지는 긴 직선에서 써요.',focus:'긴 코너에서 채우고 직선에서 쓰기',
 sectors:[[0,'출발 직선','DRIFT PARK'],[.08,'첫 큰 코너','FILL THE BOOST'],[.38,'긴 되돌이 코너','HOLD THE DRIFT'],[.55,'좌우 연결','CHANGE DIRECTION'],[.70,'긴 직선','USE THE BOOST'],[.85,'마지막 코너','LAST DRIFT']].map(([at,name,sign])=>({at,name,sign})),
 create:flatCircuit(createDriftPark,'드리프트 파크')};
export const BOOST_COURSES=Object.freeze([...RACE_COURSES.filter(c=>['tour','rhythm'].includes(c.key)),DRIFT_PARK]);
// Two ways to race. Each course keeps separate records for each of them.
export const CITY_COURSES=Object.freeze([QUEENSTOWN,...cityCourses]);
export const PRACTICE=Object.freeze({
 tour:{name:'기본 주행장',focus:'직선에서 가속하고 코너 전에 감속하기',sign:'BASIC',ink:'#00abb3'},
 rhythm:{name:'테크니컬 서킷',focus:'좌우 코너를 부드럽게 이어 돌기',sign:'TECHNICAL',ink:'#397fe2'},
 park:{name:'드리프트 파크',focus:'방향을 누르고 브레이크를 톡 눌러 미끄러지기',sign:'DRIFT',ink:'#f46a32'}
});
export const RACE_STYLES=Object.freeze({
 normal:Object.freeze({name:'일반',courses:Object.freeze([...RACE_COURSES,SONGDO,QUEENSTOWN,...cityCourses])}),
 boost:Object.freeze({name:'드리프트',courses:Object.freeze([...BOOST_COURSES,...CITY_COURSES])}),
});
export const offersStyle=(key,style)=>Boolean(RACE_STYLES[style]?.courses.some(c=>c.key===key));
export const recordIdOf=(course,style)=>raceRecordId(course.id,style);
const aliases={'bayfront-long-1':'tour','beginner-speed-1':'circuit',speed:'circuit','geometry-speed-1':'circuit','beginner-rhythm-1':'rhythm','beginner-braking-1':'braking'};
export const raceCourse=key=>[...RACE_COURSES,DRIFT_PARK,SONGDO,QUEENSTOWN,...cityCourses].find(c=>c.key===(aliases[key]||key)||c.id===key)||RACE_COURSES[0];
// A cached entry document can boot the previous save writer, even if every
// module it references was correctly versioned. Keep paths and deep links.
export function pageURL(href){
 const url=new URL(href);
 url.searchParams.set('v',ASSET_VERSION);
 return url;
}
export function courseURL(href,key,{garage=true,screen}={}){const url=pageURL(href);url.searchParams.set('course',raceCourse(key).key);if(garage)url.searchParams.set('garage','1');if(screen==='race')url.searchParams.set('screen','race');else url.searchParams.delete('screen');return url.href;}
