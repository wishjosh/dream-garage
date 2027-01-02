// Everything on the glass in the drag race: the round dial, the lights, the thin line of the race, the finger and the result.
import {onTap} from '../tap-feedback.mjs?v=pedal-lamp-1';
import {HARBOR,ZONE,DIAL,NONE,EARLY,LATE,GOOD,PERFECT,zoneOf,dialAt} from './drag-rules.mjs?v=songdo-garden-1';

const HAND='<path d="M20 45V13a5.2 5.2 0 0 1 10.4 0v17.5l11.4 2.6a6.4 6.4 0 0 1 4.9 7l-1.6 11.4A8.6 8.6 0 0 1 36.6 59H26.9a9 9 0 0 1-6.7-3L10 44.6a4.1 4.1 0 0 1 5.7-5.9z"/>';
const hand=extra=>'<svg viewBox="0 0 56 64" aria-hidden="true">'+HAND+(extra??'')+'</svg>';
const WORDS={[PERFECT]:'딱!',[GOOD]:'좋아!',[EARLY]:'빨랐어',[LATE]:'늦었어'},KINDS={[NONE]:'none',[PERFECT]:'perfect',[GOOD]:'good',[EARLY]:'early',[LATE]:'late'};
const COACH={tap:'톡!',ready:'',"":''};
const MISSED=.9; // seconds the mark of a miss stays
// Straight up is the middle of the green zone, on every gear.
const angle=at=>(-90+(at-DIAL.mid)*285)*Math.PI/180;

export function createDragScreen({strip=HARBOR,duel=false,levels,onStart,onAgain,onNext,onLeave}){
 const {gears:GEARS,length:LENGTH}=strip;
 const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=new URL('./drag.css?v=songdo-garden-1',import.meta.url).href;document.head.append(sheet);
 const box=document.createElement('div');box.id='drag';box.dataset.stage='loading';
 box.innerHTML='<div class="drag-pad-area" aria-label="화면 아무 곳이나 눌러요"></div>'+
  '<div class="drag-line" aria-hidden="true"><i class="flag"></i><b class="rival"></b><b class="mine"></b></div>'+
  '<div class="drag-lights" role="img" aria-label="신호등"><i></i><i></i><i></i></div>'+
  '<div class="drag-thumb"><p class="drag-grade" role="status"></p><div class="drag-dial"><i class="ring"></i><canvas></canvas><div class="mid"><b>1</b><span>0</span><small>km/h</small></div></div>'+
  '<div class="drag-pad"><div class="drag-finger">'+hand()+'</div><span class="drag-word"></span></div></div>'+
  '<div class="drag-open"><button type="button" class="go" data-do="start">시작</button></div>'+
  '<button type="button" class="drag-leave" data-do="leave" aria-label="차고로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M9 20v-6h6v6"/></svg></button>'+
  '<canvas class="drag-paper" aria-hidden="true"></canvas>'+
  '<section class="drag-result" aria-live="polite"><div class="head"><strong class="rank"></strong><p class="time"></p><p class="prize" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.5a3.5 3.5 0 1 0 0 5"/></svg><b></b></p><div class="marks" role="img"></div></div>'+
  '<div class="acts"><button type="button" class="next" data-do="next"><span></span><i class="steps"></i></button><button type="button" class="go" data-do="again">다시</button></div></section>'+
  '<div class="drag-pause"><button type="button" class="go" data-do="again">다시</button><button type="button" class="home" data-do="leave">차고로</button></div>'+
  '<p class="drag-note" role="status"></p>';
 document.body.append(box);
 const $=q=>box.querySelector(q),all=q=>[...box.querySelectorAll(q)];
 const lamps=all('.drag-lights i'),mine=$('.mine'),theirs=$('.drag-line .rival'),line=$('.drag-line'),paper=$('.drag-paper');
 if(duel){
  box.classList.add('duel');
  const left=$('.drag-thumb'),right=left.cloneNode(true);
  left.classList.add('left');right.classList.add('right');left.after(right);
  for(const [i,thumb] of [left,right].entries())thumb.querySelector('.drag-pad').innerHTML=`<b>${i+1}P</b><span class="drag-word"></span>`;
  $('.drag-pad-area').setAttribute('aria-label','각자 화면을 반씩 나눠 눌러요');
  $('.drag-open').insertAdjacentHTML('beforeend','<div class="lane-hint"><b>1P</b><span>각자 화면을 반씩 나눠 눌러요</span><b>2P</b></div>');
 }
 const status=document.createElement('div');status.className='drag-status';box.append(status);
 let paperTimer=0;
 const doing={start:onStart,again:onAgain,next:onNext,leave:onLeave};
 for(const b of all('[data-do]'))onTap(b,()=>{if(!box.hasAttribute('data-busy'))doing[b.dataset.do]();});
 for(const b of all('button')){b.addEventListener('pointerdown',()=>b.setAttribute('data-pressed',''));for(const type of ['pointerup','pointercancel','pointerleave'])b.addEventListener(type,()=>b.removeAttribute('data-pressed'));}

 function makeDial(thumb){
 const $=q=>thumb.querySelector(q);
 const grade=$('.drag-grade'),ring=$('.ring'),dial=$('.drag-dial'),canvas=$('.drag-dial canvas'),ink=canvas.getContext('2d'),face=document.createElement('canvas'),faceInk=face.getContext('2d');
 const gearText=$('.mid b'),speedText=$('.mid span'),pad=$('.drag-pad'),word=$('.drag-word');
 // The still part of the dial is painted once per gear; only the needle and the light move after that.
 let size=0,ratio=1,faceGear=-1,lit=-1,lastGear=-1,lastSpeed=-1,width=0;
 function resize(){
  size=dial.clientWidth;ratio=Math.min(devicePixelRatio||1,2);width=line.clientWidth;
  canvas.width=canvas.height=face.width=face.height=Math.max(1,Math.round(size*ratio));faceGear=-1;
 }
 function arc(ctx,r,from,to,thick,color){ctx.beginPath();ctx.arc(size/2,size/2,r,angle(from),angle(to));ctx.lineWidth=thick;ctx.strokeStyle=color;ctx.stroke();}
 function paintFace(gear,bright){
  faceGear=gear;lit=bright;faceInk.setTransform(ratio,0,0,ratio,0,0);faceInk.clearRect(0,0,size,size);
  const R=size/2,r=R-size*.085,thick=size*.095;
  faceInk.beginPath();faceInk.arc(R,R,R-1,0,7);faceInk.fillStyle=bright?'#c8f52a':'rgba(8,10,14,.74)';faceInk.fill();
  faceInk.lineWidth=1.5;faceInk.strokeStyle=bright?'#f1ffc0':'rgba(255,255,255,.22)';faceInk.stroke();
  arc(faceInk,r,.1,1,thick,bright?'rgba(20,26,2,.24)':'rgba(255,255,255,.13)');
  if(gear&&gear<=GEARS.length){
   const [a,b]=zoneOf(gear,ZONE.good,GEARS),[c,d]=zoneOf(gear,ZONE.perfect,GEARS);
   arc(faceInk,r,Math.min(1,b),1,thick,bright?'rgba(20,26,2,.4)':'rgba(255,112,84,.42)');
   arc(faceInk,r,a,b,thick,bright?'#7f9e12':'rgba(200,245,42,.5)');arc(faceInk,r,c,d,thick*1.25,bright?'#ffffff':'#d9ff45');
  }else if(gear===0)arc(faceInk,r,DIAL.ready-.05,DIAL.ready+.05,thick,bright?'#7f9e12':'rgba(255,255,255,.3)');
 }
 // One rule for the whole race: the dial turns green, now is the moment. At the start that is the green light.
 function draw(at,me,rival,speed,green,now){
  const gear=me.launched?me.gear:0,zone=gear&&gear<=GEARS.length&&!me.done;
  const bright=(zone?Math.abs(me.p-GEARS[gear-1])<=ZONE.good:gear===0&&green)?1:0;
  if(gear!==faceGear||bright!==lit){paintFace(gear,bright);dial.toggleAttribute('data-lit',!!bright);}
  ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,canvas.width,canvas.height);ink.drawImage(face,0,0);ink.setTransform(ratio,0,0,ratio,0,0);
  const R=size/2,r=R-size*.085,thick=size*.095,a=angle(at);
  // After a miss the old needle stays for a moment, with a bar to where the green began or ended.
  const left=me.shifts?1-(now-me.changed)/MISSED:0,kind=left>0?me.marks[me.shifts-1]:NONE;
  if(kind===EARLY||kind===LATE){
   const was=me.shifts,from=dialAt(was,GEARS[was-1]+me.errors[was-1],GEARS),edge=dialAt(was,GEARS[was-1]+(kind===EARLY?-1:1)*ZONE.good,GEARS),b=angle(from);
   ink.globalAlpha=Math.min(1,left*3);arc(ink,r,Math.min(from,edge),Math.max(from,edge,Math.min(from,edge)+.004),thick*.55,'#ff8a5c');
   ink.beginPath();ink.moveTo(R+Math.cos(b)*(r-thick*1.5),R+Math.sin(b)*(r-thick*1.5));ink.lineTo(R+Math.cos(b)*(r+thick*.62),R+Math.sin(b)*(r+thick*.62));
   ink.lineCap='round';ink.lineWidth=size*.034;ink.strokeStyle='#ff8a5c';ink.stroke();ink.lineCap='butt';ink.globalAlpha=1;
  }  arc(ink,r-thick*.72,.1,Math.max(.101,at),thick*.3,bright?'#141a02':'#f6f7f9');
  ink.beginPath();ink.moveTo(R+Math.cos(a)*(r-thick*1.5),R+Math.sin(a)*(r-thick*1.5));ink.lineTo(R+Math.cos(a)*(r+thick*.62),R+Math.sin(a)*(r+thick*.62));
  ink.lineCap='round';ink.lineWidth=size*.034;ink.strokeStyle=bright?'#141a02':'#ffffff';ink.stroke();ink.lineCap='butt';
  if(gear!==lastGear){lastGear=gear;gearText.textContent=gear||'N';}
  const kmh=Math.round(speed*3.6);if(kmh!==lastSpeed){lastSpeed=kmh;speedText.textContent=kmh;}
  if(thumb.classList.contains('right'))return;
  mine.style.transform='translateX('+(Math.min(1,me.d/LENGTH)*(width-16)).toFixed(1)+'px)';theirs.style.transform='translateX('+(Math.min(1,rival.d/LENGTH)*(width-16)).toFixed(1)+'px)';
 }
 const replay=(el,frames,time)=>el.animate(frames,{duration:time,easing:'cubic-bezier(.2,.8,.3,1)',fill:'forwards'});
 const quiet=matchMedia('(prefers-reduced-motion: reduce)');
 function showGrade(kind,row,shifts){
  grade.dataset.kind=KINDS[kind];grade.textContent=WORDS[kind]+(kind===PERFECT&&row>1?' ×'+row:'');
  replay(grade,quiet.matches?[{opacity:1},{opacity:1,offset:.8},{opacity:0}]:[{opacity:0,transform:'translateY(10px) scale(.8)'},{opacity:1,transform:'scale(1.08)',offset:.14},{opacity:1,transform:'none',offset:.75},{opacity:0,transform:'none'}],kind===PERFECT?900:750);
  if(kind>=GOOD&&!quiet.matches){ring.dataset.kind=KINDS[kind];replay(ring,[{opacity:.95,transform:'scale(1)'},{opacity:0,transform:kind===PERFECT?'scale(1.42)':'scale(1.16)'}],kind===PERFECT?520:340);}
  void shifts;
 }
 // The word and the ring are drawn once, all but unseen, before the first lights: their first picture is slow to make.
 let rehearsed=false;
 function rehearse(){
  if(rehearsed)return;rehearsed=true;grade.dataset.kind=ring.dataset.kind='perfect';grade.textContent='딱! ×2 좋아!';
  for(const el of [grade,ring])el.animate([{opacity:.012,transform:'scale(.9)'},{opacity:.012,transform:'scale(1.3)'}],260);
 }
 let coached='-';
 function coach(show){
  if(show===coached)return;coached=show;pad.dataset.coach=show;word.textContent=COACH[show]??'';
 }
 return {draw,resize,coach,grade:showGrade,
  pressed(on){pad.toggleAttribute('data-down',on);dial.toggleAttribute('data-down',on);},
  reset(){grade.getAnimations().forEach(a=>a.cancel());grade.textContent='';dial.removeAttribute('data-lit');pad.removeAttribute('data-down');dial.removeAttribute('data-down');faceGear=-1;coach('');rehearse();}
 };
 }
 const dials=all('.drag-thumb').map(makeDial);
 const resize=()=>dials.forEach(d=>d.resize());
 // Paper strips for a win: written once, then only moved. The picture is small and the fall is short.
 const COUNT=64,bits=new Float32Array(COUNT*5),tones=['#ffce6b','#f28a62','#f7e4b5','#93bad6','#c8f52a','#f6f7f9'];
 function throwPaper(){
  const w=paper.width=innerWidth,h=paper.height=innerHeight,ctx=paper.getContext('2d'),unit=Math.min(w,h);
  for(let i=0;i<COUNT;i++){bits[i*5]=Math.random();bits[i*5+1]=Math.random()*.45;bits[i*5+2]=Math.random()*6.3;bits[i*5+3]=.7+Math.random()*.6;bits[i*5+4]=(Math.random()-.5)*.2;}
  const from=performance.now();cancelAnimationFrame(paperTimer);
  const fall=now=>{
   const t=(now-from)/2600;ctx.clearRect(0,0,w,h);if(t>=1.5||box.dataset.stage!=='flash'&&box.dataset.stage!=='result'){ctx.clearRect(0,0,w,h);return;}
   for(let tone=0;tone<tones.length;tone++){
    ctx.fillStyle=tones[tone];ctx.beginPath();
    for(let i=tone;i<COUNT;i+=tones.length){
     const p=t*bits[i*5+3]-bits[i*5+1];if(p<0||p>1)continue;
     const a=bits[i*5+2]+5*p,x=w*(bits[i*5]+bits[i*5+4]*p)+Math.sin(a*1.7)*unit*.02,y=h*(-.04+1.08*p),dx=Math.cos(a)*unit*.011,dy=Math.sin(a)*unit*.011,side=Math.sin(9*p+a)*unit*.012,sx=-side*Math.sin(a),sy=side*Math.cos(a);
     ctx.moveTo(x-dx-sx,y-dy-sy);ctx.lineTo(x+dx-sx,y+dy-sy);ctx.lineTo(x+dx+sx,y+dy+sy);ctx.lineTo(x-dx+sx,y-dy+sy);ctx.closePath();
    }
    ctx.fill();
   }
   paperTimer=requestAnimationFrame(fall);
  };
  paperTimer=requestAnimationFrame(fall);
 }
 resize();
 return {pad:$('.drag-pad-area'),resize,
  draw(player,rival,race,green,now){
   dials[0].draw(player.dial,race.me,race.rival,player.speed,green,now);
   dials[1]?.draw(rival.dial,race.rival,race.me,rival.speed,green,now);
  },
  coach:(show,i=0)=>dials[i].coach(show),
  grade:(kind,row,shifts,i)=>dials[i].grade(kind,row,shifts),
  pressed:(on,i)=>dials[i].pressed(on),
  car(color){box.style.setProperty('--mine',color);},
  status(text){status.textContent=text;},
  stage(next){box.dataset.stage=next;if(next==='line')resize();},
  lamp(now){lamps.forEach((l,i)=>{l.toggleAttribute('data-on',now===i+1);});},
  race(level,first){box.toggleAttribute('data-first',first);lamps.forEach(l=>l.removeAttribute('data-on'));$('.drag-note').textContent='';dials.forEach(d=>d.reset());},
  versus({winner,times,points,complete},calm){
   $('.prize').hidden=true;$('.next').hidden=true;
   $('.rank').textContent=winner?winner+'P '+(complete?'우승':'승리'):'무승부';
   $('.time').textContent='1P  '+(times[0]/1000).toFixed(3)+' s   ·   2P  '+(times[1]/1000).toFixed(3)+' s';
   $('.marks').textContent=points.join('  –  ');
   $('.acts .go').textContent=complete?'다시 대결':'다음 경기';
   if(winner&&!calm)throwPaper();
  },
  // One tap too many lands where the thumb was drumming: there stands the button that does no harm, and the way out is far off.
  ready(on){$('.acts').inert=$('.drag-leave').inert=!on;},
  busy(on){box.toggleAttribute('data-busy',on);},
  note(text){$('.drag-note').textContent=text;},
  result({won,prize=0,time,gap,marks,level,last,calm}){
   $('.prize').hidden=!prize;$('.prize b').textContent='+'+prize+' C';
   $('.rank').textContent=won?'1위':'2위';box.toggleAttribute('data-won',won);
   $('.time').textContent=time?time.toFixed(2)+'초'+(gap?' · '+Math.max(.01,Math.abs(gap)).toFixed(2)+'초 '+(gap>0?'빨랐어요':'차이'):''):'';
   $('.marks').replaceChildren(...[...marks].map(m=>{const dot=document.createElement('i');dot.dataset.kind=KINDS[m];return dot;}));
   $('.marks').setAttribute('aria-label',[...marks].map(m=>WORDS[m]??'없음').join(', '));
   const next=$('.next');next.hidden=!won;next.querySelector('span').textContent=last?'처음 상대':'다음 상대';
   next.querySelector('.steps').replaceChildren(...Array.from({length:levels},(_,i)=>{const s=document.createElement('u');s.toggleAttribute('data-on',i<=level);return s;}));
   if(won&&!calm)throwPaper();
  },
 };
}
