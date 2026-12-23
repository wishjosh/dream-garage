// The one way every course tells of a bend: a pair of light pillars before it and arrow plates around its
// outside. Only the colour differs from course to course.
//
// turns: [{start, end, direction}] in metres; direction 1 is a left-hand bend.
const PLATE='#0b0f14';

// A dark pillar with three slanted bars of light that point into the bend.
function pillar(kit,s,side,direction,colour,off){
 const p=kit.spot(s,side,off),d=direction*side; // +1 when the bend turns toward this side
 kit.box(p,.6,4.35,1.25,{colour:PLATE});
 for(let i=0;i<3;i++){
  const h=.95+i*1.05,q=(v,k)=>kit.at(p,-.33,h+k,v);
  // Drawn on the plate that faces the coming cars: higher at the side the road goes.
  kit.quad(p,q(-.52,d>0?0:.55),q(.52,d>0?.55:0),q(.52,d>0?.93:.38),q(-.52,d>0?.38:.93),{colour,glow:true});
 }
 kit.box(p,.64,.1,1.3,{colour,glow:true,y:4.35});
}
// An arrow plate that faces the cars about to turn.
function arrow(kit,s,side,colour,off,turn){
 const p=kit.moved(kit.spot(s,side,off),{turn});
 const q=(v,h)=>kit.at(p,-.02,h,v),face=(v,h)=>kit.at(p,-.1,h,v);
 kit.quad(p,q(-1,.55),q(1,.55),q(1,1.95),q(-1,1.95),{colour:PLATE});
 for(const v of [-.8,.8])kit.bar(p,[0,0,v],[0,.6,v],.1,{colour:PLATE});
 // The bend leads away from this side, so the point of the arrow is toward the road.
 for(const v of [-.42,.28]){
  kit.quad(p,face(v+.34,.72),face(v+.64,.72),face(v+.3,1.25),face(v,1.25),{colour,glow:true});
  kit.quad(p,face(v,1.25),face(v+.3,1.25),face(v+.64,1.78),face(v+.34,1.78),{colour,glow:true});
 }
}

function countdown(kit,s,side,bars,colour,off){
 const p=kit.spot(s,side,off);if(!kit.fits(p,1,1,9.6))return false;
 kit.box(p,.14,2.5,1.15,{colour:PLATE});
 for(let i=0;i<bars;i++){const h=1.72-i*.62,q=(v,k)=>kit.at(p,-.1,h+k,v),d=side>0?1:-1;kit.quad(p,q(-.44,d>0?.34:0),q(.44,d>0?0:.34),q(.44,d>0?.3:.64),q(-.44,d>0?.64:.3),{colour,glow:true});}
 return true;
}
export function addGuides(kit,turns,{colour,off=10.6,before=32,every=9.5,early=true,skip=()=>false}){
 let gates=0,arrows=0,counts=0,last=turns.length?turns.at(-1).end-kit.track.length:0;
 for(const {start,end,direction} of turns){
  if(!skip(start-before)){for(const side of [1,-1])pillar(kit,start-before,side,direction,colour,off);gates++;}
  // After a long straight three, two and one bars count down to the pillars, on the outside of the bend.
  if(early&&start-last>170)for(const bars of [3,2,1]){const s=start-before-bars*30;if(!skip(s)&&countdown(kit,s,-direction,bars,colour,off))counts++;}
  last=end;
  const outside=-direction,length=Math.min(end-start,90);
  for(let s=start+4;s<start+length;s+=every){
   if(skip(s))continue;
   const p=kit.spot(s,outside,off);if(!kit.fits(p,1,1,9.6))continue;
   arrow(kit,s,outside,colour,off,.45);arrows++;
  }
 }
 return {gates,arrows,counts};
}

// The same start gate on every course: a dark truss with a band of light and the row of start lamps.
export function startGate(kit,{colour,s=1,reach=9.9,height=6.1,lamps=true}={}){
 const p=kit.spot(s,1,0);
 for(const side of [1,-1]){
  const q=kit.spot(s,side,reach);
  kit.box(q,1.1,height+.8,.55,{colour:PLATE});
  kit.box(q,1.14,height-.6,.09,{v:-.3,y:.6,colour,glow:true});
 }
 kit.box(p,1.1,1.15,reach*2,{y:height,colour:PLATE});
 for(const h of [.08,.98])kit.box(p,1.14,.09,reach*2-.4,{y:height+h,colour,glow:true});
 // Chequers across the face of the beam.
 const n=18,w=(reach*2-2)/n;
 for(let row=0;row<2;row++)for(let i=0;i<n;i++)if((i+row)%2)kit.quad(p,...[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>kit.at(p,-.57,height+.28+(row+y)*.3,-reach+1+(i+x)*w)),{colour:'#e9edf0',glow:true});
 if(lamps)for(let i=-2;i<=2;i++)kit.box(p,.3,.4,.4,{v:i*.8,u:-.5,y:height-.5,colour:'#c2241f',glow:true});
}
