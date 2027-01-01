import {watchFinish,createRunout,placeFinishCamera} from './finish-line.mjs?v=finish-line-1';
import {finishSoundFor} from './finish-sound.mjs?v=finish-line-1';

const colors=['#ffce6b','#f28a62','#f7e4b5','#93bad6','#e592a2','#cba2de'];
const pieces=Array.from({length:168},(_,i)=>{
 const random=step=>((i+1)*step%173)/173;
 return {x:random(47),delay:random(67)*.4-.075,drift:(random(61)-.5)*.26,
  angle:random(91)*Math.PI*2,scale:.7+random(17)*.55,color:colors[i%colors.length]};
});
function sprinkle(canvas,age,rank){
 const duration=rank===1?4:2.3;
 if(age>=duration){canvas.hidden=true;return;}
 if(canvas.width!==innerWidth||canvas.height!==innerHeight){
  canvas.width=innerWidth;canvas.height=innerHeight;
 }
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
 if(!ctx)return;
 ctx.clearRect(0,0,w,h);
 ctx.globalAlpha=.93*Math.min(1,(duration-age)*2);
 for(let i=0;i<(rank===1?pieces.length:48);i++){
  const p=pieces[i],fall=(age/duration-p.delay)/.69;
  if(fall<0||fall>1)continue;
  const angle=p.angle+fall*7,unit=Math.min(w,h)*.022*p.scale;
  const x=w*(p.x+fall*p.drift+.032*Math.sin(angle)),y=h*(fall*1.07-.045);
  ctx.fillStyle=p.color;
  ctx.setTransform(Math.cos(angle),Math.sin(angle),-Math.sin(angle),Math.cos(angle),x,y);
  ctx.fillRect(-unit/2,0,unit,unit*.6*Math.sin(p.angle+fall*13));
 }
 ctx.resetTransform();
}

const skipKeys=new Set(['Enter','Space','Escape']);
export function canSkip(age,event){
 if(age<1)return false;
 return event.type==='pointerdown'?event.button===0:
  event.type==='keydown'&&!event.repeat&&skipKeys.has(event.code);
}
function showChaseResult(flash,rank){
 // The elapsed time was already formatted from the official result in game.mjs.
 const en=document.documentElement.lang==='en';
 const place=flash.querySelector('#flash-rank'),suffix=document.createElement('sup');
 suffix.textContent=en?(['','st','nd','rd'][rank]||'th'):'위';
 place.replaceChildren(String(rank),suffix);
 const title=document.createElement('b');
 title.className='marina-title';
 title.textContent=en?(rank===1?'Race won':'Finished'):(rank===1?'우승':'완주');
 flash.append(title);
}
export function installFinish(root,{audio,sound,camera,track,groundHeight,done}){
 const arrivals=root.querySelector('ol'),skip=root.querySelector('button'),canvas=root.querySelector('canvas');
 let flagTime=null,history=[],run=null,rank=0,resuming=false,skipKey=null;
 function showFlag(){
  if(flagTime!==null||run.picture)return;
  flagTime=run.age;
  root.querySelector('.result-flash').hidden=false;
  audio.play(finishSoundFor(rank));
 }
 function place(){
  if(!run||run.chase)return;
  placeFinishCamera(camera,track,groundHeight,run.lane);
  if(!canvas.hidden&&flagTime!==null)sprinkle(canvas,run.age-flagTime,rank);
 }
 function close(skipped){
  if(!run)return;
  run=null;root.hidden=true;sound.stop();audio.fade(skipped ? .15 : .45);done();
 }
 function input(event){
  if(event.type==='keydown'&&event.code===skipKey&&event.repeat){event.preventDefault();return;}
  if(!run||event.type==='keydown'&&!skipKeys.has(event.code))return;
  event.preventDefault();
  if(event.type==='keydown')skipKey=event.code;
  if(canSkip(run.age,event))close(true);
 }
 root.addEventListener('pointerdown',input);
 skip.addEventListener('click',event=>{if(run&&run.age>=1&&event.detail===0)close(true);});
 window.addEventListener('keydown',input,true);
 window.addEventListener('keyup',event=>{
  if(event.code===skipKey){event.preventDefault();skipKey=null;}
 },true);
 document.addEventListener('visibilitychange',()=>{
  if(!run)return;
  resuming=true;
  if(document.hidden)audio.fade();
 });
 // The rain and the spray slow down with the cars.
 return {place,watch(physics){history=watchFinish(physics);},get picture(){return run?.picture;},end:()=>close(true),get pace(){return run?Math.min(1,run.pace):1;},
  begin({physics,order,elapsed,place:position,team,reduced,onLive,chase=false}){
   rank=position;resuming=false;
   sound.fadeOut();flagTime=null;
   root.classList.toggle('marina-chase',chase);
   const flash=root.querySelector('.result-flash');
   flash.hidden=true;
   flash.querySelector('.marina-title')?.remove();
   if(chase)showChaseResult(flash,rank);
   canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);
   arrivals.replaceChildren();
   skip.hidden=true;root.hidden=false;
   canvas.hidden=chase||reduced||rank>3;
   run=createRunout({physics,order,rank,elapsed,history,reduced,chase,onLive,onArrival:chase?null:(id,position)=>{
    const {name,color}=team(id),row=document.createElement('li');
    const number=document.createElement('strong'),dot=document.createElement('i');
    number.textContent=position+'위';dot.style.setProperty('--car',color);
    row.append(number,dot,name);arrivals.append(row);
   }});
   history=[];
   showFlag();place();
  },
  step(dt){
   if(!run||document.hidden)return;
   if(resuming){resuming=false;return;}
   if(run.step(dt))return close(false);
   showFlag();
   if(skip.hidden&&run.age>=1){skip.hidden=false;sound.stop();}
   if(!canvas.hidden&&flagTime!==null)sprinkle(canvas,run.age-flagTime,rank);
  },
 };
}
