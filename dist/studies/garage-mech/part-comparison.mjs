import {itemById,tuning} from '../../garage-core.mjs?v=canyon-impact-1';
import {vehicleConfig,looseGrip} from '../../race-handling.mjs?v=canyon-impact-1';
import {createCar,stepCar,DT} from '../../handling-physics.mjs?v=english-1';
import {measurements} from './part-measurements.mjs?v=english-1';
import {RACE_COURSES} from '../../race-courses.mjs?v=canyon-impact-1';
import {VEHICLES} from '../../race-coupes/catalog.mjs?v=canyon-impact-1';

const groups=['engine','tires','brakes'];
const colors=['#c0cad8','#d4f56b'];
const numeric=(n,d)=>n.toFixed(d);
const XY=(x,y,angle=0)=>[x,y,angle];
const duration=2800;

function getResult(car,loadout) {
  // The dirt compound uses the stock road settings. Only the sand test below
  // can compare it on loose ground. Never predict a faster lap from that test.
  const key=groups.map(group=>loadout[group]==='tires-dirt'?'stock':loadout[group].split('-')[1]).join('/');
  return measurements.cars[car][key];
}

// Flat patch of Speed Ring runoff. At 60 km/h with the throttle released the
// car stays below the earth-drag threshold. Use the same steering for both runs.
function sandTurn(car,loadout){
  const c=vehicleConfig(car,tuning({garage:{[car]:loadout}},car));
  const mu=looseGrip('runoff',c.sandGrip);
  c.frontMu*=mu;c.rearMu*=mu;
  const state=createCar(60),points=[];
  state.z=0;
  for(let i=0;i<=168;i++){
    if(i%4===0)points.push([state.x,state.z,state.heading]);
    if(i<168)stepCar(state,{steer:.45},DT,{walls:false,vehicle:c});
  }
  return points;
}

export function partComparison(save,item) {
  const car=save.car, loadout=save.garage[car], candidate={...loadout,[item.category]:item.id};
  const before=getResult(car,loadout), after=getResult(car,candidate);
  const fitted=loadout[item.category], same=fitted===item.id;
  const long=item.id==='engine-gt';
  const scores=RACE_COURSES.map(course=>{
    const i=measurements.tracks.indexOf(course.key);
    return {course,seconds:before.laps[i]?.[0]-after.laps[i]?.[0]};
  }).filter(row=>row.seconds>=.025).sort((a,b)=>b.seconds-a.seconds).slice(0,2);

  let caption,metrics,tradeoff;
  if(item.category==='engine'){
    const advantage=long?after.longSpeed>before.longSpeed:after.launch<before.launch;
    caption=long?(advantage?'긴 길에서 더 빨라요':'긴 길 끝에서 느려요'):(advantage?'출발이 빨라요':'출발이 느려요');
    metrics=[['0 → 100km/h',before.launch,after.launch,2,'초'],[measurements.straight+'m 끝 속도',before.longSpeed,after.longSpeed,1,'km/h']];
    if(item.id==='engine-sprint'){
      tradeoff='긴 직선 끝에서는 GT 엔진이 더 빨라요.';
    } else if(item.id==='engine-gt'){
      const sprint=getResult(car,{...loadout,engine:'engine-sprint'});
      tradeoff=sprint.launch<after.launch?'출발해서 100km/h에 닿는 시간은 스프린트가 더 짧아요.':'스프린트보다 사는 데 더 많은 코인이 들어요.';
    } else {
      tradeoff='스프린트와 GT는 처음 출발할 때 더 빨라요.';
    }
  } else if(item.category==='tires' && [item.id,fitted].includes('tires-dirt')){
    const paths=[loadout,candidate].map(kit=>sandTurn(car,kit));
    const [from,to]=paths.map(points=>points.at(-1)[0]);
    const dirt=item.id==='tires-dirt';
    caption=dirt?'모래에서 더 잘 돌아요':'모래에서 덜 돌아요';
    metrics=[['모래에서 옆으로 간 거리',from,to,1,'m'],
      ['포장도로 접지력',itemById(fitted).grip*100,item.grip*100,0,'%']];
    tradeoff=dirt?'모래에서는 여전히 느려져요. 포장도로에서는 그립 타이어가 더 잘 돌아요.':'모래에서 방향을 잡을 때는 흙길 타이어가 더 좋아요.';
    return {before,after,scores:[],caption:same?'바꿀 부품을 골라요':caption,metrics,tradeoff,same,long,group:item.category,car,paths};
  } else if(item.category==='tires'){
    caption=after.cornerError<before.cornerError?'코너에서 덜 밀려요':'코너에서 더 밀려요';
    metrics=[['선을 지키는 진입 속도',before.cornerSpeed,after.cornerSpeed,1,'km/h'],
      [measurements.corner+'km/h로 돌 때 밀린 거리',before.cornerError,after.cornerError,1,'m']];
    tradeoff=item.id==='tires-grip'?'코너에 너무 빠르게 들어가면 그립 타이어도 바깥으로 밀려요.':'빠른 코너에서는 그립 타이어가 선을 따라가기 쉬워요.';
  } else {
    caption=after.stop<before.stop?'더 짧게 서요':'서는 데 더 멀리 가요';
    metrics=[['100km/h에서 서는 거리',before.stop,after.stop,1,'m']];
    tradeoff=item.id==='brakes-sport'?'코너에서 브레이크와 핸들을 함께 세게 쓰면 타이어가 먼저 미끄러질 수 있어요.':'똑같은 곳에서 밟으면 스포츠 브레이크가 먼저 서요.';
  }
  return {before,after,scores,caption:same?'바꿀 부품을 골라요':caption,metrics,tradeoff,same,long,group:item.category,car};
}

function vehicle(car,color,outline) {
  const hatch=VEHICLES[car].series==='해치백';
  const body=hatch?'M-13 -6L7 -6.5Q14 -6 14 -3V3Q14 6 7 6.5L-13 6Q-16 5 -16 2V-2Q-16 -5 -13 -6Z':
    'M-13 -6.5L-7 -7 3 -5.8 11 -6Q15 -5 15 -2V2Q15 5 11 6L3 5.8 -7 7 -13 6.5Q-16 5.5 -16 2V-2Q-16 -5.5 -13 -6.5Z';
  const glass=hatch?'M-10 -4H3L6 -2.8V2.8L3 4H-10Z':'M-9 -3.2L-1 -4.1 4 -3V3L-1 4.1 -9 3.2Z';
  return `<path d="M-12-8H-6V8H-12ZM7-7.6h5V7.6H7Z" fill="#080a10"/>
    <path d="${body}" fill="${color}" stroke="${outline}" stroke-width="1.4"/>
    <path d="${glass}" fill="#26384a" stroke="#aebed3" stroke-opacity=".65" stroke-width=".6"/>
    <path d="M11-4l2 1m-2 7 2-1" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M-13-4v1m0 7V3" stroke="#ff9260" stroke-width="1.8" stroke-linecap="round"/>`;
}

const path=points=>points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
const marks=(start,end)=>`<path d="M${start} 22v70m${end-start} -70v70" stroke="#d9e1ef" stroke-width="1.1" stroke-dasharray="3 3"/>`;

function straightDemo({before,after,long,group}) {
  const rows=[before,after], brake=group==='brakes';
  const length=brake?Math.max(before.stop,after.stop):long?measurements.straight:Math.max(before.rolling[43],after.rolling[43]);
  const x=value=>21+176*value/length;
  const samples=brake?rows.map(row=>row.stopping):rows.map(row=>row.rolling);
  const ticks=brake?samples[0].length:long?Math.min(...samples.map(row=>row.findIndex(a=>a>=length)))+1:44;
  const frames=samples.map((row,i)=>row.slice(0,ticks).map(value=>XY(x(Math.min(value,length)),40+i*41)));
  let road=`<rect x="6" y="21" width="212" height="80" rx="7" fill="#253141"/>
    <path d="M7 59h210" stroke="#536176" stroke-dasharray="6 5"/>
    ${marks(21,brake?211:197)}`;
  if(brake) {
    road+=rows.map((row,i)=>`<path d="M21 ${40+i*41}H${x(row.stop)}" stroke="${colors[i]}" stroke-opacity=".46" stroke-width="3" stroke-dasharray="${i?'0':'4 4'}"/>
      <path d="M${x(row.stop)} ${28+i*41}v24" stroke="${colors[i]}" stroke-width="2"/>`).join('');
    road+=`<g class="demo-heat" transform="translate(204 111)">
      <circle r="11" fill="#30262b" stroke="#b68f86"/><circle r="8.6" fill="none" stroke="#ff7138" stroke-width="2.6"/>
      <circle r="2.4" fill="#eccca5"/><path d="M3 -8h5v8H5Z" fill="#f4a361"/>
    </g>`;
  } else if(long) {
    road+='<path d="M197 22v78" stroke="#e1e7ee" stroke-width="5" stroke-dasharray="6 6"/>';
  }
  return {road,frames};
}

function cornerDemo({before,after}) {
  // Both panels use 1.44 drawing units per metre on both axes. A second copy
  // of the same road keeps two cars from covering each other as they start.
  const point=([x,z],i)=>XY(25+z*1.44+i*109,99-x*1.44);
  const center=[[0,-10],...Array.from({length:17},(_,i)=>{
    const a=i*Math.PI/32;
    return [40*(1-Math.cos(a)),40*Math.sin(a)];
  }),[63,40]];
  const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
  const frames=[before,after].map((row,panel)=>row.turning.map((p,i,a)=>{
    const xy=point(p,panel),prev=point(a[Math.max(0,i-1)],panel),next=point(a[Math.min(a.length-1,i+1)],panel);
    return [...xy.slice(0,2),angle(prev,next)];
  }));
  const road=`<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M112 6v98" stroke="#435266"/>${frames.map((row,i)=>{
      const track=path(center.map(p=>point(p,i)));
      return `<path d="${track}" stroke="#5d6b7c" stroke-width="26"/>
        <path d="${track}" stroke="#273444" stroke-width="23.04"/>
        <path d="${track}" stroke="#8694a4" stroke-width="1.15" stroke-dasharray="4 4"/>
        <path d="${path(row)}" stroke="${colors[i]}" stroke-dasharray="${i?'0':'3 3'}" stroke-width="1.9"/>`;
    }).join('')}</g>`;
  return {road,frames,corner:true};
}

function sandDemo(paths){
  const frames=paths.map((points,i)=>points.map(([x,z,a])=>XY(15+i*110+z*3.84,96-x*3.84,-a*180/Math.PI)));
  const road=frames.map((row,i)=>`<rect x="${i*110+3}" y="5" width="106" height="104" rx="6" fill="#93603e"/>
    <path d="M${i*110+3} 21h106" stroke="#283848" stroke-width="30"/>
    <path d="M${i*110+3} 34h106" stroke="#eee4ce" stroke-dasharray="8 4"/>
    <path d="${path(row)}" stroke="${colors[i]}" fill="none" stroke-width="2.2" stroke-dasharray="${i?'0':'4 3'}"/>`).join('');
  return {road,frames,corner:true};
}

function showMotion(host,comparison,color) {
  const {group,caption,car,same}=comparison;
  const {road,frames,corner}=comparison.paths?sandDemo(comparison.paths):group==='tires'?cornerDemo(comparison):straightDemo(comparison);
  host.innerHTML=`<div class="demo-legend"><span>장착</span><span>선택</span></div>
    <svg class="part-demo-road" viewBox="${corner?'0 0 224 113':'0 0 224 123'}" aria-hidden="true">
      ${road}${frames.map((row,i)=>`<g data-demo-car><g transform="scale(${corner?.56:1})">${vehicle(car,color,colors[i])}</g></g>`).join('')}
    </svg><strong>${caption}</strong>`;
  host.setAttribute('aria-label','장착 부품과 선택 부품의 주행 비교. '+caption);
  const cars=host.querySelectorAll('[data-demo-car]');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let animations=[];
  const transform=([x,y,angle])=>`translate(${x}px,${y}px) rotate(${angle}deg)`;
  function update(){
    animations.forEach(animation=>animation.cancel());
    animations=[];
    const still=media.matches||same;
    host.dataset.motion=still?'still':'loop';
    cars.forEach((car,i)=>{
      const row=frames[i];
      car.style.transform=transform(row.at(-1));
      if(!still){
        const keyframes=row.map((frame,j)=>({transform:transform(frame),offset:.04+.76*j/(row.length-1)}));
        keyframes.unshift({transform:transform(row[0]),offset:0});
        keyframes.push({transform:transform(row.at(-1)),offset:1});
        animations.push(car.animate(keyframes,{duration,iterations:Infinity}));
      }
    });
    const heat=host.querySelector('.demo-heat');
    if(heat){
      heat.style.opacity=.77;
      if(!still) animations.push(heat.animate([{opacity:.30},{opacity:.92,offset:.37},{opacity:.42}],{duration,iterations:Infinity}));
    }
  }
  update();
  media.addEventListener('change',update);
  return ()=>{
    media.removeEventListener('change',update);
    animations.forEach(animation=>animation.cancel());
  };
}

export function fillPartComparison(host, dialog, save, item, color, diagram) {
  const comparison=partComparison(save,item);
  const {metrics,scores,tradeoff,same}=comparison;
  dialog.querySelector('.part-detail-body').innerHTML=`<section><h3>무엇이 좋아요</h3>
    <dl>${metrics.map(([label,from,to,d,unit])=>`<div><dt>${label}</dt>
      <dd>${numeric(from,d)===numeric(to,d)?'':`<span>${numeric(from,d)}</span><span aria-hidden="true">→</span>`}<b>${numeric(to,d)}</b><small>${unit}</small></dd></div>`).join('')}</dl></section>
    <section><h3>어디서 좋아요</h3>
      ${comparison.paths?'<p>스피드 링의 평평한 모래에서 시속 60km로 시작해 1.4초 동안 같은 각도로 돌렸어요.</p>':scores.length?`<ul>${scores.map(({course,seconds})=>`<li><span class="map">${diagram(course)}</span>
        <span>${course.name}<small>시험 한 바퀴가 ${numeric(seconds,2)}초 빨라요</small></span></li>`).join('')}</ul>`:
        `<p>${same?'다른 부품을 고르면 서킷을 비교해요.':'이 시험에서는 앞선 기록이 없어요.'}</p>`}</section>
    <section><h3>아쉬운 점</h3><p>${tradeoff}</p></section>`;
  return showMotion(host,comparison,color);
}
