// One sharpness rule for every course. The screen starts as sharp as the device allows (at most 1.5 pixels
// per screen point), steps down by a quarter when the race runs below about 45 frames a second, and steps back
// up after five smooth seconds. A level that just failed is not tried again for half a minute, so the
// picture does not keep flickering between two sharpnesses.
export const TOP_RATIO=1.5;
const STEP=.25,SLOW_MS=22,SMOOTH_MS=18.5,SLOW_FRAMES=90,SMOOTH_FRAMES=300,RETRY_MS=30000;

export function topRatio(devicePixelRatio=1,width=1,height=1){
 return Math.max(1,Math.min(devicePixelRatio,TOP_RATIO,Math.max(1,2880/Math.max(width,height,1))));
}

export function createQuality(top){
 let ratio=top,slow=0,smooth=0,failed=Infinity,failedAt=-Infinity;
 return {
  get ratio(){return ratio;},
  // Call when the screen size changes: the ceiling moves, the step reached so far is kept.
  setTop(next){top=next;ratio=Math.min(ratio,top);},
  // frameMs is the smoothed time between frames; racing is false on menus, countdown and pause.
  sample(frameMs,racing,now){
   if(!racing){slow=smooth=0;return ratio;}
   slow=frameMs>SLOW_MS?slow+1:Math.max(0,slow-1);
   smooth=frameMs<SMOOTH_MS?smooth+1:0;
   if(slow>SLOW_FRAMES&&ratio>1){failed=ratio;failedAt=now;ratio=Math.max(1,ratio-STEP);slow=smooth=0;}
   else if(smooth>=SMOOTH_FRAMES&&ratio<top){
    const next=Math.min(top,ratio+STEP);
    if(next<failed||now-failedAt>RETRY_MS)ratio=next;
    smooth=0;
   }
   return ratio;
  },
 };
}
