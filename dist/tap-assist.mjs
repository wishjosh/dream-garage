// A phone sends no click while another finger rests on the screen, and none when the finger slips a little on the way up.
// Small hands holding the phone do both all the time, so a press is judged here from the finger itself.
const HELD='[data-control],[data-drive-target],#boost'; // these act on the press and keep their own pointer
const TARGET='button,a,input,select,label,summary,dialog';
export const SLIP=40,EDGE=26,WAIT=350,LATE=3000,BRIEF=600,REST=1200;
// A second tap on the same spot this soon belongs to the button that was there before (ms, px), and nobody can aim at a
// button in the first moment it is on the screen.
export const AGAIN=400,SPOT=40,AIM=120;

export function installTapAssist({view=window,near=()=>0}={}){
 const down=new Set(),presses=new Map(),lost=new Set(),listeners=[],roots=[view.document].filter(Boolean);
 let closed=-Infinity,waiting=null,stray=false,last=null,shown=-Infinity;
 const on=(type,fn)=>{view.addEventListener(type,fn,{capture:true});listeners.push([type,fn]);};
 const buttonOf=event=>event.composedPath().find(node=>node.localName==='button')??null;
 const gap=(el,x,y)=>{const r=el.getBoundingClientRect();return r.width?Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom)):Infinity;};
 // A finger that lands just beside a button meant the button.
 const nearest=event=>{
  const reach=near();if(!reach||event.composedPath().some(node=>node.matches?.('a,input,select,label,textarea')))return null;
  const root=event.composedPath()[0]?.getRootNode?.();let best=null,least=reach;
  for(const el of root?.querySelectorAll?.('button:not(:disabled)')??[]){const far=gap(el,event.clientX,event.clientY);if(far<=least&&el.getClientRects().length){best=el;least=far;}}
  return best;
 };
 // The garage redraws its buttons. If that happened under the finger, answer with the same button's new copy.
 const living=({el,root,x,y})=>{
  if(el.isConnected)return el;
  const twin=root?.elementFromPoint?.(x,y)?.closest('button');
  return twin&&el.dataset.action&&twin.dataset.action===el.dataset.action&&twin.dataset.value===el.dataset.value?twin:null;
 };
 // What could be pressed in the picture the finger saw. A redrawn copy of a button is still the same button.
 const nameOf=el=>el.dataset?.action?el.dataset.action+'|'+(el.dataset.value??''):el;
 const picture=()=>roots.flatMap(root=>[...root.querySelectorAll?.(TARGET)??[]]).filter(el=>el.getClientRects().length)
  .map(el=>({name:nameOf(el),box:el.getBoundingClientRect()}));
 const wasThere=(el,x,y)=>last.seen.some(({name,box})=>name===nameOf(el)&&x>box.left-12&&x<box.right+12&&y>box.top-12&&y<box.bottom+12);
 // The screen changes under a quick second tap, or while a slow phone is still busy. Such a tap was meant for the old picture.
 const missed=(event,el)=>{
  if(!last||!el||el.matches?.(HELD)||wasThere(el,event.clientX,event.clientY))return false;
  return event.timeStamp<shown+AIM||event.timeStamp-last.up<AGAIN&&Math.hypot(event.clientX-last.x,event.clientY-last.y)<=SPOT;
 };
 const redrawn=()=>{shown=Infinity;view.requestAnimationFrame(()=>view.setTimeout(()=>{shown=view.performance.now();}));};
 const watchers=[];
 function answer(el){
  if(!el||el.disabled||!el.getClientRects().length)return;
  presses.clear(); // a finger that was only holding the phone while another one pressed means nothing when it lifts
  closed=Infinity;
  try{el.click();}finally{closed=view.performance.now()+LATE;} // the work itself may take a while
 }
 on('pointerdown',event=>{
  closed=-Infinity;stray=false; // from here on, a click belongs to this new press
  if(event.pointerType!=='touch')return;
  down.add(event.pointerId);
  const direct=buttonOf(event),el=direct??nearest(event);
  if(missed(event,el??event.composedPath().find(node=>node.matches?.(TARGET))??null)){stray=true;lost.add(event.pointerId);event.stopImmediatePropagation();return;}
  if(el&&!el.disabled&&!el.matches(HELD))presses.set(event.pointerId,{el,root:el.getRootNode(),direct:Boolean(direct),x:event.clientX,y:event.clientY,at:view.performance.now(),crowded:false});
  if(down.size>1)for(const press of presses.values())press.crowded=true;
 });
 on('pointercancel',event=>{down.delete(event.pointerId);presses.delete(event.pointerId);if(lost.delete(event.pointerId))event.stopImmediatePropagation();});
 on('pointerup',event=>{
  down.delete(event.pointerId);
  if(lost.delete(event.pointerId)){event.stopImmediatePropagation();return;}
  const press=presses.get(event.pointerId);presses.delete(event.pointerId);
  if(!press)return;
  const slid=Math.hypot(event.clientX-press.x,event.clientY-press.y),held=view.performance.now()-press.at;
  const el=living(press);
  if(!press.direct&&held>BRIEF||press.crowded&&held>REST)return; // a finger resting there is not a press
  if(!el||slid>(press.direct?SLIP:12)||gap(el,event.clientX,event.clientY)>EDGE)return;
  last={x:event.clientX,y:event.clientY,up:event.timeStamp,seen:picture()};
  if(press.crowded||!press.direct||el!==press.el||slid>8)return answer(el);
  // An ordinary tap: the phone's own click is on its way. Only answer if it never comes.
  view.clearTimeout(waiting?.timer);
  waiting={timer:view.setTimeout(()=>{waiting=null;answer(living(press));},WAIT)};
 });
 on('click',event=>{
  if(!event.isTrusted||event.detail===0)return;
  if(stray||view.performance.now()<closed){event.preventDefault();event.stopImmediatePropagation();return;}
  if(waiting){view.clearTimeout(waiting.timer);waiting=null;}
 });
 const forget=()=>{down.clear();presses.clear();lost.clear();view.clearTimeout(waiting?.timer);waiting=null;};
 on('blur',forget);on('pagehide',forget);
 // The page itself never scrolls. An iPhone may still leave it pushed up after the keyboard or a turn, and then every
 // button is drawn in one place and felt in another.
 const level=()=>{if(view.scrollX||view.scrollY)view.scrollTo(0,0);};
 on('resize',level);on('focusout',()=>view.setTimeout(level,120));
 return{
  // The garage draws its screens inside a root of its own and changes them without a page load.
  watch(root){
   roots.push(root);
   const seer=new view.MutationObserver(list=>{if(list.some(row=>[...row.addedNodes,...row.removedNodes].some(node=>node.localName==='button'||node.querySelector?.('button'))))redrawn();});
   seer.observe(root,{childList:true,subtree:true});watchers.push(seer);
  },
  dispose(){forget();for(const seer of watchers)seer.disconnect();for(const[type,fn]of listeners)view.removeEventListener(type,fn,{capture:true});},
 };
}
