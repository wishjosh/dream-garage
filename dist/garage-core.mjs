import {byCar,DEFAULT_CAR} from './race-coupes/catalog.mjs?v=songdo-garden-1';
import {COUPES} from './race-coupes/customization.mjs?v=songdo-garden-1';
import {COURSE_IDS} from './race-course-ids.mjs?v=songdo-garden-1';
import {normalizeRaceView} from './race-views.mjs?v=exterior-views-1';
import {ALL_CUPS as CUPS, normalizeCups} from './race-cups.mjs?v=songdo-garden-1';
import {normalizeMedals} from './course-medals.mjs?v=songdo-garden-1';

export const CARS=['tavaculo','f2002','porsche','rally-hatch','muscle-coupe'];
export const CATEGORIES={paint:'색',wheels:'휠',engine:'엔진',tires:'타이어',brakes:'브레이크'};
export const CATALOG=[
 {id:'paint-stock',category:'paint',name:'원래 색',price:0,description:'처음 만난 모습 그대로',color:null},
 {id:'paint-mint',category:'paint',name:'아쿠아 민트',price:300,description:'수변 도시를 닮은 산뜻한 민트',color:'#58cbae'},
 {id:'paint-sunset',category:'paint',name:'선셋 오렌지',price:400,description:'노을처럼 빛나는 나만의 색',color:'#c9541c',finish:'metallic',trim:'#172937'},
 {id:'paint-violet',category:'paint',name:'드림 바이올렛',price:500,description:'네온 야경과 어울리는 보랏빛',color:'#8a70c8',finish:'metallic'},
 {id:'paint-rookie-cup',category:'paint',name:'루키 레드',cup:'rookie',description:'루키 컵 우승으로 받는 체리빛 도색',color:'#c01f3c',finish:'metallic'},
 {id:'paint-grand-prix',category:'paint',name:'트로피 골드',cup:'grand-prix',description:'그랑프리 우승으로 받는 금빛 도색',color:'#cb9638',finish:'metallic'},
 {id:'paint-master-cup',category:'paint',name:'마스터 플래티넘',cup:'master',earnedOnly:true,description:'마스터 컵 우승으로 받는 푸른 은빛 도색',color:'#9fbbc8',finish:'metallic'},
 {id:'paint-drift-coral',category:'paint',name:'코랄 플레어',cup:'drift-rookie',description:'드리프트 루키 컵의 산호빛 도색',color:'#fa5548',finish:'metallic',trim:'#342333'},
 {id:'paint-drift-jade',category:'paint',name:'제이드 펄',cup:'drift-grand-prix',description:'드리프트 그랑프리의 비취빛 도색',color:'#008e85',finish:'metallic',trim:'#cfd9c5'},
 {id:'paint-drift-onyx',category:'paint',name:'오닉스 골드',cup:'drift-master',earnedOnly:true,description:'드리프트 마스터 컵의 검정과 금빛 도색',color:'#241f31',finish:'metallic',trim:'#edb852'},
 {id:'paint-blue',category:'paint',name:'일렉트릭 블루',price:400,description:'도시를 가르는 선명한 파랑',color:'#1a84d0'},
 {id:'paint-lemon',category:'paint',name:'레몬 옐로',price:400,description:'멀리서도 눈에 띄는 밝은 노랑',color:'#efcb1c'},
 {id:'paint-lime',category:'paint',name:'라임 그린',price:400,description:'풀빛처럼 싱그러운 연두',color:'#98c62a'},
 {id:'paint-pink',category:'paint',name:'핫 핑크',price:500,description:'한눈에 알아보는 선명한 분홍',color:'#db4580'},
 {id:'paint-black',category:'paint',name:'스텔스 블랙',price:600,description:'밤의 도로를 닮은 깊은 검정',color:'#1d2026',finish:'metallic'},
 {id:'wheels-stock',category:'wheels',name:'원래 휠',price:0,description:'차량 고유의 휠 디자인'},
 {id:'wheels-gold',category:'wheels',name:'골드 스타',price:600,description:'골드 링과 다섯 갈래 스포크',color:'#ffce64',spokes:5},
 {id:'wheels-club-cup',category:'wheels',name:'클럽 챔피언 휠',cup:'club',description:'클럽 컵 우승으로 받는 은빛 휠',color:'#dadbed',spokes:8},
 {id:'wheels-drift',category:'wheels',name:'드리프트 식스',cup:'drift-club',description:'청동빛 여섯 갈래 스포츠 휠',color:'#cd874a',spokes:6},
 {id:'wheels-neon',category:'wheels',name:'네온 터빈',price:800,description:'민트 링과 열 갈래 스포크',color:'#5ff5e9',spokes:10},
 {id:'engine-stock',category:'engine',name:'기본 엔진',price:0,description:'처음부터 편안하게 달리는 엔진',force:1,maxSpeed:1},
 {id:'engine-sprint',category:'engine',name:'스프린트 엔진',price:800,description:'출발과 코너 탈출이 더 힘차게',force:1.18,maxSpeed:1},
 {id:'engine-gt',category:'engine',name:'GT 엔진',price:2000,description:'속도가 붙을수록 힘차게 · 긴 직선에서 더 빨라요',force:1.17,maxSpeed:1.17,rollingForce:1.1},
 {id:'tires-stock',category:'tires',name:'기본 타이어',price:0,description:'도심 코스를 위한 기본 접지',grip:1},
 {id:'tires-grip',category:'tires',name:'그립 타이어',price:1200,description:'접지 +18% · 코너에서 더 든든하게',grip:1.18},
 {id:'tires-dirt',category:'tires',name:'흙길 타이어',price:1000,description:'스피드 링 모래에서 방향을 잡기 쉬워요.',grip:1,sandGrip:1.32},
 {id:'brakes-stock',category:'brakes',name:'기본 브레이크',price:0,description:'속도를 줄이는 기본 제동 장치',brake:1},
 {id:'brakes-sport',category:'brakes',name:'스포츠 브레이크',price:900,description:'제동력 +20% · 코너 진입을 준비해요',brake:1.2}
];
export const DEFAULT_LOADOUT=Object.fromEntries(Object.keys(CATEGORIES).map(c=>[c,c+'-stock']));
export const itemById=id=>CATALOG.find(item=>item.id===id);
export function normalizeSave(raw){
 const source=raw&&typeof raw==='object'&&raw.version===1?raw:{};
 const cups=normalizeCups(source.cups);
 const owned=new Set(CATALOG.filter(i=>i.price===0).map(i=>i.id));
 if(Array.isArray(source.owned))for(const id of source.owned)if(itemById(id))owned.add(id);
 for(const cup of CUPS)if(cup.reward&&cups.won.includes(cup.id))owned.add(cup.reward);
 const garage={};for(const car of CARS){garage[car]={...DEFAULT_LOADOUT};for(const c of Object.keys(CATEGORIES)){const id=source.garage?.[car]?.[c];if(owned.has(id)&&itemById(id)?.category===c)garage[car][c]=id;}}
 const best={};for(const car of CARS)if(Number.isFinite(source.best?.[car])&&source.best[car]>=0)best[car]=source.best[car];
 const courseBest={};for(const id of COURSE_IDS)if(source.courseBest?.[id]){courseBest[id]={};for(const car of CARS)if(Number.isFinite(source.courseBest[id][car])&&source.courseBest[id][car]>=0)courseBest[id][car]=source.courseBest[id][car];}
 return {version:1,courseBest,medals:normalizeMedals(source.medals,courseBest),cups,coins:Math.max(0,Math.min(1e9,Math.floor(Number(source.coins)||0))),best,car:CARS.includes(source.car)?source.car:'tavaculo',view:normalizeRaceView(source.view),assist:source.assist!==false,auto:!!source.auto,owned:[...owned],garage,races:Math.max(0,Math.floor(Number(source.races)||0))};
}
export function transact(save,car,id){
 const item=itemById(id);if(!item||!(save.legacy ? COUPES : CARS).includes(car))return {ok:false,reason:'invalid'};
 const owned=save.owned.includes(id);if(!owned&&item.cup)return {ok:false,reason:'cup_locked'};
 if(!owned&&save.coins<item.price)return {ok:false,reason:'funds',missing:item.price-save.coins};
 if(!owned){save.coins-=item.price;save.owned.push(id);}
 save.garage[car][item.category]=id;
 return {ok:true,purchased:!owned,item};
}
// Each car's character. Parts multiply these, and opponents keep the shared base car.
export const CAR_TRAITS=byCar(row=>row.traits);
export function tuning(save,car){
 const loadout=save.garage[car],trait=CAR_TRAITS[car]??CAR_TRAITS[DEFAULT_CAR],engine=itemById(loadout.engine), tires=itemById(loadout.tires);
 return {force:engine.force*trait.force,maxSpeed:engine.maxSpeed*trait.maxSpeed,grip:tires.grip*trait.grip,brake:itemById(loadout.brakes).brake*trait.brake,
  ...(tires.sandGrip?{sandGrip:tires.sandGrip}:{}),
  ...(engine.rollingForce?{rollingForce:engine.rollingForce}:{}),
 };
}
