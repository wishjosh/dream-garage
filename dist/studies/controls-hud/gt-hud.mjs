import {raceDistance} from '../../race-core.mjs?v=marina-cups-1';
import {mapProjection} from '../../race-hud.mjs?v=marina-cups-1';

// Original vector instruments; all values come from the running game.
export function installGrandTouringHud({exteriorOnly = false} = {}) {
 const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=new URL('./gt-hud.css?v=songdo-garden-1',import.meta.url).href;document.head.append(sheet);
 const pedalsSheet = document.createElement('link');
 pedalsSheet.rel = 'stylesheet';
 pedalsSheet.href = new URL('../../race-pedals.css?v=race-hud-1', import.meta.url).href;
 document.head.append(pedalsSheet);
 if (!exteriorOnly) {
  const cockpitSheet = document.createElement('link');
  cockpitSheet.rel = 'stylesheet';
  cockpitSheet.href = new URL('./cockpit-instruments.css?v=exterior-views-1', import.meta.url).href;
  document.head.append(cockpitSheet);
 }
 for (const face of document.querySelectorAll('#drive-console .gas-face, #drive-console .brake-face')) {
  const grip = document.createElement('span');
  grip.className = 'racing-pedal-grip';
  grip.setAttribute('aria-hidden', 'true');
  face.append(grip);
 }
 const hud=document.getElementById('hud'),root=document.createElement('div');root.id='gt-readout';
 // One thick engine-speed band in slanted cells; the last ones are the red zone.
 const cells=Array.from({length:14},(_,i)=>{const x=2+i*9.5,top=n=>16-12*(n/14)**1.3,rise=22-top(i),lean=rise*.2;return `<path d="M${x.toFixed(1)} 22l${lean.toFixed(1)} ${(-rise).toFixed(1)}h7.6l${(-lean).toFixed(1)} ${rise.toFixed(1)}z" class="${i>11?'red':i>9?'warm':''}"/>`;}).join('');
 const english=document.documentElement.lang==='en';
 const positionTitle=english?'POSITION':'순위';
 const qualifyingTitle=english?'QUALIFYING':'예선';
 root.innerHTML=`
  <div class="gt-position"><span class="gt-eyebrow">${positionTitle}</span><div><b id="gt-rank">4</b><span id="gt-total">/ 4</span><i></i><span class="gt-distance"><small>주행</small><strong id="gt-progress">8<span>%</span></strong></span></div><div class="gt-progress-rail"><span id="gt-progress-fill"></span></div></div>
  <div class="gt-timing"><span class="gt-eyebrow">경과 시간</span><strong id="gt-time">0:00.00</strong></div>
  <button id="gt-map" aria-label="전체 코스 지도 보기 · 일시정지"><svg viewBox="0 0 160 92" aria-hidden="true"><path class="gt-map-shadow"/><path class="gt-map-line"/><g id="gt-map-cars"></g></svg><span id="gt-course">브레이크 루프</span></button>
  <div class="gt-instrument" aria-label="속도와 기어, 엔진 회전">
   <svg class="gt-rev" viewBox="0 0 140 22" aria-hidden="true">${cells}</svg>
   <strong id="gt-speed">0</strong><span class="gt-unit">km/h</span><strong id="gt-gear">N</strong>
  </div>`;
 hud.append(root);
 const byId=id=>root.querySelector('#'+id);
 const refs=Object.fromEntries(['rank','total','progress','progress-fill','time','course','speed','gear','map-cars'].map(id=>[id,byId('gt-'+id)]));
 byId('gt-map').onclick=()=>document.getElementById('map-open').click();
 const positionLabel=root.querySelector('.gt-position .gt-eyebrow');
 const instrument=root.querySelector('.gt-instrument'),revCells=[...root.querySelectorAll('.gt-rev path')];
 let currentTrack=null,projection=null,markers=[];
 const svgNS='http://www.w3.org/2000/svg';
 function update({readout,elapsed,soloLap,qualifying,rank,player,racers,track,course}) {
  if(document.body.dataset.controlsDesign!=='gt')return;
  const heading=soloLap?'LAP':qualifying?qualifyingTitle:positionTitle;
  if(positionLabel.textContent!==heading)positionLabel.textContent=heading;
  refs.rank.textContent=soloLap||(qualifying?'Q':rank);refs.total.textContent=soloLap||qualifying?'':'/ '+racers.length;
  const progress=Math.max(0,Math.min(100,raceDistance(player)/track.length*100));
  refs.progress.innerHTML=Math.floor(progress)+'<span>%</span>';refs['progress-fill'].style.width=progress+'%';
  const minutes=Math.floor(elapsed/60),seconds=(elapsed%60).toFixed(2).padStart(5,'0');refs.time.textContent=minutes+':'+seconds;
  refs.speed.textContent=readout.kmh;refs.gear.textContent=readout.gear;
  const lit=Math.round(readout.ratio*revCells.length);revCells.forEach((cell,i)=>cell.classList.toggle('on',i<lit));
  instrument.classList.toggle('red-zone',readout.rpm>6800);instrument.classList.toggle('backing',readout.gear==='R');refs.course.textContent=course;
  if(currentTrack!==track){
   currentTrack=track;projection=mapProjection(track.bounds,160,92,10);
   const path=track.frames.filter((_,i)=>i%3===0).map((f,i)=>(i?'L':'M')+projection.point(f.x,f.z).map(v=>v.toFixed(2)).join(',')).join(' ')+' Z';
   root.querySelectorAll('.gt-map-shadow,.gt-map-line').forEach(p=>p.setAttribute('d',path));
  }
  if(markers.length!==racers.length){refs['map-cars'].replaceChildren();markers=racers.map(()=>{const c=document.createElementNS(svgNS,'circle');refs['map-cars'].append(c);return c;});}
  racers.forEach((r,i)=>{const point=projection.point(r.x,r.z),self=r===player;markers[i].setAttribute('cx',point[0]);markers[i].setAttribute('cy',point[1]);markers[i].setAttribute('r',self?4:2.3);markers[i].setAttribute('class',self?'gt-map-player':'gt-map-rival');});
 }
 return{update};
}
