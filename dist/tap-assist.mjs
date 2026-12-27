// A phone sends no click while another finger rests on the screen, and none when the finger slips a little on the way up.
// Small hands holding the phone do both all the time, so a press is judged here from the finger itself.
const HELD='[data-control],[data-drive-target],#boost'; // these act on the press and keep their own pointer
export const SLIP=40,EDGE=26,WAIT=350,LATE=500,BRIEF=600;

export function installTapAssist({view=window,near=()=>0}={}){
 const down=new Set(),presses=new Map(),listeners=[];
 let answered=-Infinity,waiting=null;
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
 function answer(el){
  if(!el||el.disabled||!el.getClientRects().length)return;
  answered=view.performance.now();
  presses.clear(); // a finger that was only holding the phone while another one pressed means nothing when it lifts
  el.click();
 }
 on('pointerdown',event=>{
  if(event.pointerType!=='touch')return;
  answered=-Infinity; // from here on, a click belongs to this new press
  down.add(event.pointerId);
  const direct=buttonOf(event),el=direct??nearest(event);
  if(el&&!el.disabled&&!el.matches(HELD))presses.set(event.pointerId,{el,root:el.getRootNode(),direct:Boolean(direct),x:event.clientX,y:event.clientY,at:view.performance.now(),crowded:false});
  if(down.size>1)for(const press of presses.values())press.crowded=true;
 });
 on('pointercancel',event=>{down.delete(event.pointerId);presses.delete(event.pointerId);});
 on('pointerup',event=>{
  down.delete(event.pointerId);
  const press=presses.get(event.pointerId);presses.delete(event.pointerId);
  if(!press)return;
  const slid=Math.hypot(event.clientX-press.x,event.clientY-press.y);
  const el=living(press);
  if(!press.direct&&view.performance.now()-press.at>BRIEF)return; // resting beside a button is not a press
  if(!el||slid>(press.direct?SLIP:12)||gap(el,event.clientX,event.clientY)>EDGE)return;
  if(press.crowded||!press.direct||el!==press.el||slid>8)return answer(el);
  // An ordinary tap: the phone's own click is on its way. Only answer if it never comes.
  view.clearTimeout(waiting?.timer);
  waiting={timer:view.setTimeout(()=>{waiting=null;answer(living(press));},WAIT)};
 });
 on('click',event=>{
  if(!event.isTrusted||event.detail===0)return;
  if(view.performance.now()-answered<LATE){event.preventDefault();event.stopImmediatePropagation();return;}
  if(waiting){view.clearTimeout(waiting.timer);waiting=null;}
 });
 const forget=()=>{down.clear();presses.clear();view.clearTimeout(waiting?.timer);waiting=null;};
 on('blur',forget);on('pagehide',forget);
 return{dispose(){forget();for(const[type,fn]of listeners)view.removeEventListener(type,fn,{capture:true});}};
}
