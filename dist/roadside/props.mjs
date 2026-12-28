// Things more than one course uses. All stand on a spot of the kit (u along the lap, v away from the road).
const SHIRTS=['#8f3a34','#a08436','#35608c','#a9a69c','#367058','#7d4a60','#2c3038','#99603a'],SKIN=['#d9a67e','#b57a52','#8a5a3a','#e8bd98'];
// One row of seated people.
export function crowd(kit,p,{width=8,v=0,y=0,gap=.66,full=.72}={}){
 for(let u=-width/2+gap/2;u<width/2;u+=gap){
  if(kit.random()>full)continue;
  const at=u+(kit.random()-.5)*.18,h=.5+kit.random()*.14;
  kit.box(p,.44,h,.3,{u:at,v,y,colour:SHIRTS[Math.floor(kit.random()*8)]});
  kit.box(p,.21,.24,.21,{u:at,v,y:y+h+.03,colour:SKIN[Math.floor(kit.random()*4)]});
 }
}
// A stepped stand, rows rising away from the road.
export function stand(kit,p,{width=8,rows=5,step=1.05,rise=.52,from=-3,tile='plain',colour='#8b9094',seat='#3b4a55',full=.72}={}){
 for(let r=0;r<rows;r++){
  const h=.5+r*rise,v=from+r*step;
  kit.box(p,width,h,step+.02,{v,front:tile,colour});
  kit.box(p,width-.2,.12,.5,{v,y:h,colour:seat});
  crowd(kit,p,{width:width-.4,v,y:h+.1,full});
 }
}
// A row of flags on tall poles; each cloth is one flat colour, so nothing has to be read.
// With `loose` the flags are only listed, for a course where a car can reach them (breakables.mjs).
export function flags(kit,s0,s1,side,off,colours,{every=8,height=6.4,loose=null}={}){
 let i=0;
 for(let s=s0;s<=s1;s+=every,i++){
  const p=kit.spot(s,side,off);if(!kit.fits(p,1,1,9.6))continue;
  if(loose){loose.push({x:p.x,y:p.y,z:p.z,yaw:Math.atan2(p.vx,p.vz),height,colour:colours[i%colours.length]});continue;}
  kit.bar(p,[0,0,0],[0,height,0],.1,{colour:'#c6ccd0'});
  const q=(v,h)=>kit.at(p,v*.25,h,v),c=colours[i%colours.length];
  kit.quad(p,q(.05,height-3.6),q(.95,height-3.4),q(1.02,height-.35),q(.05,height-.1),{colour:c});
 }
}
export function hay(kit,p){for(const [u,y] of [[-.75,0],[.75,0],[0,.85]])kit.box(p,1.45,.82,.9,{u,y,front:'hay',top:'hay',ends:'hay'});}
// A tapering lamp mast with a lit head.
export function mast(kit,p,{height=9,arm=2.4,colour='#2c3338',light='#ffd9a0'}={}){
 kit.bar(p,[0,0,0],[0,height,0],.2,{colour});kit.bar(p,[0,height,0],[0,height+.25,-arm],.13,{colour});
 kit.box(p,.34,.1,.9,{v:-arm+.2,y:height+.1,colour:light,glow:true});
}
// A flood-light tower: lattice legs and a rack of lamps.
export function floodlight(kit,p,{height=20,colour='#3a4046',light='#ffe9c4',rows=2,across=5}={}){
 for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])kit.bar(p,[u,0,v],[u*.4,height,v*.4],.2,{colour});
 for(let h=2.5;h<height;h+=3.2){const k=1-.6*h/height,n=1-.6*Math.min(1,(h+3.2)/height);for(const v of [-1,1]){kit.bar(p,[-k,h,v*k],[n,Math.min(height,h+3.2),v*n],.1,{colour});kit.bar(p,[-k,h,v*k],[k,h,v*k],.1,{colour});}}
 kit.box(p,across*1.2,rows*1.1+.3,.3,{y:height,colour:'#1d2226'});
 for(let r=0;r<rows;r++)for(let i=0;i<across;i++)kit.box(p,.86,.78,.1,{u:(i-(across-1)/2)*1.16,v:-.22,y:height+.28+r*1.1,colour:light,glow:true});
}
// A string of small lamps sagging between two points.
export function lights(kit,p,from,to,{sag=1.2,count=14,colours=['#ffd08a'],size=.2,cable='#1a1c20'}={}){
 let last=from;
 for(let i=1;i<=count;i++){
  const t=i/count,q=from.map((v,k)=>v+(to[k]-v)*t);q[1]-=4*sag*t*(1-t);
  kit.bar(p,last,q,.05,{colour:cable});if(i<count)kit.box(p,size,size,size,{u:q[0],y:q[1]-size,v:q[2],colour:colours[i%colours.length],glow:true});last=q;
 }
}
