import {steeringGrip} from './drive-console.mjs?v=touch-controls-1';
const clamp=v=>Math.max(-1,Math.min(1,v));
export function createSlide(){return{id:null,origin:0,range:1,leftRange:1,value:0};}
export function beginSlide(s,id,x,width){if(s.id!==null)return false;s.id=id;s.origin=x;s.range=s.leftRange=72;s.value=0;return true;}
// A thumb that lands close to the screen edge has less room to the left, so full lock comes sooner there.
export function fitSlide(s,range){s.range=range;s.leftRange=Math.min(range,Math.max(32,s.origin-8));}
export function moveSlide(s,id,x){if(id!==s.id)return;const moved=s.origin-x;s.value=clamp(moved/(moved>0?s.leftRange:s.range));}
export function releaseSlide(s,id=s.id){if(id!==s.id)return;s.id=null;s.value=0;}
export function installCitySteering({canDrive,onChange,followRail=false,saved='slide',onMode=()=>{}}){
 const pad=document.getElementById('thumb-steering'),knob=pad.querySelector('.thumb-knob'),label=pad.querySelector('.thumb-caption');
 const rail=pad.querySelector('.steering-rail');
 if(followRail)rail.append(knob);
 const selectors=['steering-mode','pause-steering-mode'].map(id=>document.getElementById(id));
 const slide=createSlide();let mode=(new URLSearchParams(location.search).get('steering')??saved)==='buttons'?'buttons':'slide';
 const paint=()=>{
   pad.classList.toggle('pressed',slide.id!==null);
   const grip=followRail?{left:50-slide.value*50,top:50}:steeringGrip(slide.value);
   knob.style.left=grip.left+'%';knob.style.top=grip.top+'%';
   knob.style.transform='translate(-50%,-50%)';
   pad.setAttribute('aria-valuenow',String(Math.round(-slide.value*100)));
   pad.setAttribute('aria-valuetext',slide.value===0?'중앙':(slide.value>0?'왼쪽 ':'오른쪽 ')+Math.round(Math.abs(slide.value)*100)+'%');
   label.textContent=slide.id===null?'조향':'놓으면 중앙으로';
 };
 const clear=()=>{const id=slide.id;releaseSlide(slide);if(id!==null&&pad.hasPointerCapture(id))pad.releasePointerCapture(id);paint();};
 const sync=()=>{document.body.dataset.steering=mode;pad.hidden=mode!=='slide';document.querySelector('.steering').hidden=mode==='slide';selectors.forEach(s=>s.value=mode);paint();};
 selectors.forEach(s=>s.onchange=()=>{clear();mode=s.value==='slide'?'slide':'buttons';onMode(mode);onChange();sync();});
 // A lost end event must never leave the wheel held: see the touch audit below.
 let justBegan=false,adopt=false,touchOwned=false;
 const begin=e=>{
   if(!beginSlide(slide,e.pointerId,e.clientX,pad.clientWidth))return false;
   if(followRail)fitSlide(slide,Math.max(1,rail.getBoundingClientRect().width/2));
   touchOwned=e.pointerType==='touch';justBegan=touchOwned;adopt=false;
   try{pad.setPointerCapture(e.pointerId);}catch{}
   paint();return true;
 };
 pad.onpointerdown=e=>{
   if(mode!=='slide'||!canDrive()||(e.pointerType==='mouse'&&e.button!==0))return;
   e.preventDefault();begin(e);
 };
 pad.onpointermove=e=>{
   // The thumb that replaced a vanished owner takes the wheel from where it is.
   if(adopt&&slide.id===null&&e.pointerType==='touch'&&mode==='slide'&&canDrive()){e.preventDefault();begin(e);justBegan=false;return;}
   if(e.pointerId!==slide.id)return;e.preventDefault();moveSlide(slide,e.pointerId,e.clientX);paint();
 };
 const release=e=>{if(e.pointerId!==slide.id)return;clear();};
 pad.onpointerup=release;pad.onpointercancel=release;pad.onlostpointercapture=release;pad.oncontextmenu=e=>e.preventDefault();
 for(const type of ['pointerup','pointercancel'])addEventListener(type,release,true);
 // iOS can take a touch for a system gesture (such as the edge swipe) without ending it for the page.
 // The list of live touches then no longer contains the steering thumb, so release the wheel from it.
 const onPad=touches=>Array.from(touches).filter(t=>t.target?.nodeType&&pad.contains(t.target));
 const audit=e=>{
   const began=justBegan;justBegan=false;
   const live=onPad(e.touches);
   if(!live.length)adopt=false;
   if(slide.id===null||!touchOwned)return;
   if(!live.length){clear();return;}
   if(e.type==='touchstart'&&!began){const fresh=onPad(e.changedTouches);if(fresh.length===live.length){clear();adopt=true;}}
 };
 for(const type of ['touchstart','touchend','touchcancel'])document.addEventListener(type,audit,{capture:true,passive:true});
 // Keep a drag that starts beside the screen edge from becoming the browser's back swipe.
 pad.addEventListener('touchstart',e=>{if(mode==='slide'&&canDrive()&&e.cancelable)e.preventDefault();},{passive:false});
 // Keyboard steering remains available, with key-up clearing the command.
 pad.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();};
 sync();return{clear,use(next){if(next===mode)return;clear();mode=next;onChange();sync();},get mode(){return mode;},get active(){return slide.id!==null;},get touch(){return touchOwned;},get value(){return slide.value;},snapshot:()=>({mode,active:slide.id!==null,value:slide.value})};
}
