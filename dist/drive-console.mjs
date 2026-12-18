// Only the display follows the curved rail. Driving still uses the same 72px input.
const clamp=v=>Math.max(-1,Math.min(1,v));
export function steeringGrip(value){const n=clamp(-value);return{left:50+37*n,top:17+66*(n*.82)**2};}
// What a finger drives after moving onto `hit`. A finger may slide between the pedals and the
// drift button, but reverse answers only a press that began on the reverse button itself.
export function driveTarget(began,hit){return hit==='reverse'&&began!=='reverse'?null:hit||null;}
// Pedals and the drift button sit in the console; the reverse button stands next to 복귀.
export function installDriveConsole({canDrive,onPointer}){
 const root=document.getElementById('drive-console'),reverse=document.getElementById('reverse');
 const boxes={steer:[38,593,1030,791],brake:[1069,571,1411,787],gas:[1451,388,1600,787],grip:[1175,120,1441,242]};
 const file=new URL('./assets/ui/graphite-console.png',import.meta.url).href;
 document.querySelectorAll('[data-console-art]').forEach(el=>{const b=boxes[el.dataset.consoleArt],w=b[2]-b[0],h=b[3]-b[1],im=new Image();im.src=file;im.alt='';im.draggable=false;el.style.aspectRatio=w+'/'+h;Object.assign(im.style,{width:1774/w*100+'%',left:-b[0]/w*100+'%',top:-b[1]/h*100+'%'});if(['gas','brake'].includes(el.dataset.consoleArt))im.style.height=887/h*100+'%';el.append(im);});
 const targets=[...root.querySelectorAll('[data-drive-target]'),reverse],pointers=new Map();
 function release(id){const p=pointers.get(id);if(!p)return;pointers.delete(id);onPointer(id,null,false);if(typeof id==='number'&&p.capture.hasPointerCapture?.(id))p.capture.releasePointerCapture(id);}
 function clear(){for(const id of [...pointers.keys()])release(id);}
 const drive=(p,hit)=>onPointer(p.id,driveTarget(p.began,hit),true);
 for(const el of targets){
  const target=el.dataset.driveTarget;
  el.onpointerdown=e=>{if(!canDrive()||(e.pointerType==='mouse'&&e.button!==0)||pointers.has(e.pointerId))return;e.preventDefault();const p={id:e.pointerId,capture:el,began:target};pointers.set(p.id,p);el.setPointerCapture(p.id);drive(p,target);};
  el.onpointermove=e=>{const p=pointers.get(e.pointerId);if(!p)return;e.preventDefault();const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drive-target]');drive(p,targets.includes(hit)?hit.dataset.driveTarget:null);};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>release(e.pointerId));
  el.oncontextmenu=e=>e.preventDefault();
  if(target!=='reverse'&&target!=='drift')continue;
  const id='key-'+target;
  el.onkeydown=e=>{
   if(!['Enter',' '].includes(e.key)||!canDrive())return;
   e.preventDefault();e.stopPropagation();
   if(e.repeat||pointers.has(id))return;
   const p={id,capture:el,began:target};pointers.set(id,p);drive(p,target);
  };
  el.onkeyup=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();release(id);}};
  el.onblur=()=>release(id);
 }
 return{clear,get activeCount(){return pointers.size;},snapshot:()=>({active:pointers.size}),
  paint(input){for(const el of targets){const on=!!input[el.dataset.driveTarget];el.classList.toggle('pressed',on);el.setAttribute('aria-pressed',String(on));}root.dataset.brake=String(!!input.brake);root.dataset.throttle=String(!!input.throttle);}};
}
