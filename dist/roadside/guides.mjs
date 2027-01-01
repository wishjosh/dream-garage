import * as T from '../vendor/three.module.js';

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

const raceNames={
 'songdo-1':'SONGDO',
 'city-geometry-1':'CLUB CIRCUIT','geometry-rhythm-1':'RHYTHM LINK',
 'speed-ring-circuit-1':'SPEED RING','geometry-braking-1':'BRAKE LOOP','drift-park-1':'DRIFT PARK'
};
// One sign per venue. Its uprights, shoulders and braces share the course's roadside batches.
function finishBoard(kit,p,reach,h,colour,name){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
 const ctx=canvas.getContext('2d'),bg=ctx.createLinearGradient(0,0,0,128);
 bg.addColorStop(0,'#263647');bg.addColorStop(1,'#0c1928');
 ctx.fillStyle=bg;ctx.fillRect(0,0,1024,128);
 ctx.fillStyle=colour;
 for(const y of [0,121])ctx.fillRect(0,y,1024,7);
 ctx.fillStyle='#fffcf1';ctx.textAlign='center';ctx.font='italic 900 84px Arial';
 ctx.fillText(name,512,95,720);
 for(const i of [26,886])for(let x=0;x<4;x++)for(let y=0;y<3;y++)
  if((x+y)%2===0)ctx.fillRect(i+x*27+(2-y)*4,23+y*27,27,27);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const sign=new T.Mesh(new T.PlaneGeometry(14.4,1.8),new T.MeshBasicMaterial({map,toneMapped:false}));
 sign.position.set(...kit.at(p,-.72,h+.84,0));sign.rotation.y=Math.atan2(-p.ux,-p.uz);
 sign.name=name+' finish';kit.scene.add(sign);
 kit.box(p,1.4,1.78,14.36,{y:h-.05,colour:PLATE});
 for(const side of [-1,1]){
  const v=reach*side;
  kit.box(p,1.2,1.24,reach-7.16,{v:side*(reach+7.16)/2,y:h,colour:'#ccc8b7'});
  kit.bar(p,[0,h-3.65,v],[0,h+.25,side*6.92],.42,{colour:'#eee9dc'});
  kit.bar(p,[0,h-2.25,v],[0,h+.25,side*8.02],.14,{colour});
  kit.box(p,1.45,.19,reach-7.12,{v:side*(reach+7.12)/2,y:h+.52,colour,glow:true});
 }
 kit.shadeRoad(-1.5,1.5,{strength:.32});
}

export function startGate(kit,{colour,s=1,reach=9.9,height=6.1,lamps=true}={}){
 const name=raceNames[kit.track.id];
 const p=kit.spot(name?0:s,1,0);
 if(name)finishBoard(kit,p,reach,height,colour,name);
 for(const side of [1,-1]){
  const q=kit.spot(name?0:s,side,reach);
  kit.box(q,1.1,height+.8,.55,{colour:PLATE});
  kit.box(q,1.14,height-.6,.09,{v:-.3,y:.6,colour,glow:true});
 }
 kit.box(p,1.1,1.15,reach*2,{y:height,colour:PLATE});
 for(const h of [.08,.98])kit.box(p,1.14,.09,reach*2-.4,{y:height+h,colour,glow:true});
 if(!name){
 // Chequers across the face of the beam.
 const n=18,w=(reach*2-2)/n;
 for(let row=0;row<2;row++)for(let i=0;i<n;i++)if((i+row)%2)kit.quad(p,...[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>kit.at(p,-.57,height+.28+(row+y)*.3,-reach+1+(i+x)*w)),{colour:'#e9edf0',glow:true});
 }
 if(lamps)for(let i=-2;i<=2;i++)kit.box(p,.3,.4,.4,{v:i*.8,u:-.5,y:height-.5,colour:'#c2241f',glow:true});
}
