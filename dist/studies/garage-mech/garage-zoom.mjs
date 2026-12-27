// How far the car is magnified and shifted inside its frame. The camera itself stays where it is, so a close look
// never ends up inside the bodywork and every place on screen keeps matching the car.
export const REST=Object.freeze({s:1,x:0,y:0});
export const STEP=1.45,WHOLE_LIMIT=3.6,CLOSE_LIMIT=2.4,LET_GO=.85;
export const zoomLimit=close=>close?CLOSE_LIMIT:WHOLE_LIMIT;

// Keep the car within reach: the frame may slide only over what the magnification has pushed outside it.
export function heldZoom({s,x,y},{frameWidth,frameHeight},close,least=close?.6:.92){
 const scale=Math.min(zoomLimit(close),Math.max(least,s)),roomX=Math.max(0,scale-1)*frameWidth/2,roomY=Math.max(0,scale-1)*frameHeight/2;
 return{s:scale,x:Math.min(roomX,Math.max(-roomX,x)),y:Math.min(roomY,Math.max(-roomY,y))};
}
// The spot between the fingers stays between the fingers. Both points count from the middle of the frame.
export function pinchedZoom(start,ratio,from,to,frame,close){
 const {s}=heldZoom({...start,s:start.s*ratio},frame,close),grown=s/start.s;
 return heldZoom({s,x:to.x-(from.x-start.x)*grown,y:to.y-(from.y-start.y)*grown},frame,close);
}

// Two fingers on the car, or the wheel of a mouse.
export function bindPinch(surface,{enabled=()=>true,begin,change,end,wheel,scope=surface.ownerDocument.defaultView}){
 const fingers=new Map();let start=null;
 const read=()=>{
  const box=surface.getBoundingClientRect(),[a,b]=[...fingers.values()];
  return{gap:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),mid:{x:(a.x+b.x)/2-box.left-box.width/2,y:(a.y+b.y)/2-box.top-box.height/2}};
 };
 const stop=()=>{if(start){start=null;end();}};
 surface.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='touch'||!enabled()||fingers.size>1||event.target.closest('button'))return;
  fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(fingers.size<2)return;
  begin();start=read();
  for(const id of fingers.keys())try{surface.setPointerCapture(id);}catch{}
  event.preventDefault();
 });
 surface.addEventListener('pointermove',event=>{
  const finger=fingers.get(event.pointerId);if(!finger)return;
  finger.x=event.clientX;finger.y=event.clientY;
  if(!start)return;
  const now=read();change(now.gap/start.gap,start.mid,now.mid);event.preventDefault();
 });
 const lift=event=>{if(fingers.delete(event.pointerId))stop();};
 for(const type of ['pointerup','pointercancel'])scope.addEventListener(type,lift,true);
 scope.addEventListener('blur',()=>{fingers.clear();stop();});
 surface.addEventListener('wheel',event=>{
  if(!enabled())return;
  event.preventDefault();
  const box=surface.getBoundingClientRect();
  wheel(Math.exp(-event.deltaY*(event.deltaMode?.05:.0016)),{x:event.clientX-box.left-box.width/2,y:event.clientY-box.top-box.height/2});
 },{passive:false});
 return{get active(){return Boolean(start);},cancel(){fingers.clear();stop();}};
}
