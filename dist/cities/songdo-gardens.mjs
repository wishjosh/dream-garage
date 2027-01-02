// Street-level planting, forecourts and window colours for the Songdo route.
// Use the existing window atlas and street batch. Do not consume the city's RNG.
export function glazing(rect,x,y,w,h,storey,levels,bay,profile,lit,blind){
 const seed=profile*33+bay*17+storey*53;
 const sky=Math.min(1,storey/Math.min(6,levels*.58));
 const warm=lit&&storey>0;
 const pane=warm?0xc4bab0:[0x84a3b4,0x9eafb5,0x9aa9a7,0x91afbb][profile%4];
 const f=.83+.1*sky+.055*Math.sin(seed);
 rect(x,y,w,h,pane,f);
 // Broad bands of reflected crowns cross adjacent panes. Patches at the
 // lower floors lean toward the colour of the park, upper ones toward sky.
 const scales=[0x799395,0x748b92,0x839794,0x7e908c];
 if(storey<3){
  const high=storey===2;
  for(let i=0;i<Math.ceil(w);i++){
   const u=bay+(i+.5)/w;
   const crown=.7+.27*Math.sin(profile+u*1.7)+.12*Math.cos(u*4.3)+.05*Math.sin(i*12.1+seed);
   const rise=Math.min(1,Math.max(.05,1.32*crown+.28-storey*.5));
   rect(x+i,y,1,h*rise,scales[profile%4],f);
   rect(x+i,y,1,h*rise*.68,high?0x71878b:0x637e7d,f);
  }
 }else rect(x,y,w,h*.29,0x758f9e,f);
 if(blind)rect(x,y+h*.81,w,h*.19,0xbac3bc,f);
 if(!storey){
  rect(x,y,w,h*.14,0x48585c);
  rect(x,y+h*.85,w,h*.15,0x617478);
 }
}

export function songdoGardens(track,{align,box,quad,tint}){
 const {frames,length,height,waterAt}=track;
 const beds=[],doors=[];
 const pale=tint(0xd6cfc0),stone=tint(0xadae9e),ash=tint(0x848c86);
 const deep=tint(0x5b645f),earth=tint(0x535c47),coping=tint(0xdfdbc9);
 const slate=tint(0x475563),timber=tint(0x986847),joint=tint(0x959a90);
 const lawn=tint(0x809357),shade=tint(0x465a41);
 const frame=s=>frames[Math.floor(s/length*frames.length)%frames.length];
 function planter(s,x,y,z,tx,tz,w,h,kind){
  align(x,y,z,tx,tz);
  box(0,-1.15,0,1.32,h+1.09,w,ash);
  box(0,h-.09,0,1.4,.12,w+.11,coping);
  box(0,h+.03,0,1.13,.014,w-.18,earth);
  beds.push([s,x,y+h,z,tx,tz,w-.25,kind]);
 }
 function terrace(s,side,f,offset,x,y,z,w,d){
  // The local positive Z axis points out of the front door towards the kerb.
  const u=-side*f.rx,v=-side*f.rz,b=d*.5,r=w*.5;
  const world=(l,t)=>[x+v*l+u*t,z-u*l+v*t];
  const end=Math.abs(offset)-12.4;
  if(end<=b+.8)return;
  const floor=.214,sill=f.y-y+.195;
  const level=t=>floor+(sill-floor)*Math.max(0,(t-b)/(end-b));
  const point=(l,t,dy=0)=>[l,level(t)+dy,t];
  function strip(l,r,p,q,c,e=c,dy=0){
   quad(point(l,q,dy),point(r,q,dy),point(r,p,dy),point(l,p,dy),c,e);
  }
  // A shaded apron wraps the plinth. Narrow joints and a contrasting walk
  // continue towards the sidewalk, keeping the middle of each entrance open.
  align(x,y,z,u,v);
  box(0,-2,0,w+2.6,2.2,d+1.35,ash);
  for(const side of [-1,1]){
   const l=side*(r+1.3);
   quad([l,-1.7,-b],[l,-1.7,b],[l,.07,b],[l,.07,-b],shade,ash);
   box(side*(r+.96),.055,0,.78,.13,d+.91,stone);
  }
  const left=-r-1.3,right=r+1.3;
  strip(left,right,b-.02,b+.74,stone,deep);
  strip(left,right,b+.74,end,tint(0xb8b6a9),ash);
  const c=Math.min(2.45,w*.15);
  strip(-c,c,b+.03,end,coping,stone,.019);
  for(const sign of [-1,1]){
   const margin=sign*c;
   strip(margin-.075,margin+.075,b+.04,end,ash,deep,.028);
   const l=sign*(r+1.29);
   quad(point(l,b),point(l,end),point(l,end,-2),point(l,b,-2),stone,ash);
  }
  const n=Math.ceil((end-b)/2.15);
  for(let k=1;k<n;k++){
   const t=b+(end-b)*k/n;
   strip(left,right,t,t+.045,joint,joint,.03);
  }
  quad(point(left,end),point(right,end),point(right,end,-1.6),point(left,end,-1.6),ash,deep);
  const [mx,mz]=world(0,end);
  doors.push([mx,mz]);
  // Recessed planting against the sides of the podium.
  for(const k of [-1,1]){
   const [a,o]=world(k*(r+1.14),b*.17);
   beds.push([s,a,y+.18,o,u,v,d*.79,'base']);
  }
  for(const sign of [-1,1]){
   const width=r-c-.52;
   const q=b+Math.min(3,(end-b)*.51);
   const [a,o]=world(sign*(r+c)*.5,q);
   planter(s,a,y+level(q),o,v,-u,width,.5,'garden');
   // Wooden seat on the street side of a raised bed.
   align(a,y+level(q),o,u,v);
   box(0,.24,.79,width*.79,.14,.44,deep);
   box(0,.38,.81,width*.8,.08,.5,timber);
   box(0,.455,.79,width*.8,.014,.035,deep);
  }
 }
 // Along the outer edge of the footway the ramp to the park follows the
 // sampled road. The narrow border remains continuous across elevation changes.
 function section(f,side,d,dy){return [f.x+side*f.rx*d,f.y+dy,f.z+side*f.rz*d]}
 function promenade(){
  align(0,0,0,0,1);
  for(const side of [-1,1]){
   for(let i=0;i<frames.length;i+=3){
    const s=i*length/frames.length;
    if((s>1306&&s<1434)||(s>2819&&s<2922))continue;
    const a=frames[i],b=frames[(i+Math.min(3,frames.length-i))%frames.length];
    const waterfront=s>2090&&s<2540;
    const court=s>1045&&s<1248&&side>0;
    const hanok=s>1560&&s<1880&&side<0;
    const p=(f,d,dy)=>section(f,side,d,dy);
    const band=(l,r,yl,yr,col,end=col)=>quad(p(a,l,yl),p(b,l,yl),p(b,r,yr),p(a,r,yr),col,end);
    const [x,,z]=p(a,16,0);
    if(waterAt(x,z))continue;
    const width=court?19:waterfront?16.6:hanok?15.5:13.65;
    band(12.435,12.76,.208,.203,ash);
    band(12.76,width,.203,.178,waterfront?timber:hanok?stone:pale,stone);
    band(width,width+.24,.178,.17,ash);
    band(width+.24,width+.6,.17,-.19,stone,deep);
    band(width+.6,width+2.65,-.19,-.52,shade,lawn);
    band(width+2.65,width+3.55,-.52,-1.52,lawn,shade);
   }
  }
 }
 // The two monuments sit on different local grades. Connect their stone
 // bases to the terrain in short flights, leaving the centreline of sight open.
 function grounds(){
  function site(x,z,angle){
   const u=Math.sin(angle),v=Math.cos(angle),y=height(x,z);
   align(x,y,z,u,v);
   return (l,t)=>[x+v*l+u*t,z-u*l+v*t];
  }
  const hall=site(614,550,3.44);
  for(let k=0;k<6;k++){
   const t=54.6+k*2.1;
   box(0,-6,t,201+k*2.2,8.56-.63*k,2.45,k%2?stone:ash);
   box(0,2.56-.63*k,t,201.4+k*2.2,.13,2.48,pale);
  }
  // Broad paved walk flanked by grass terraces and pairs of trees.
  const ground=(l,t)=>{
   const [x,z]=hall(l,t);return [x,height(x,z)+.08,z];
  };
  align(0,0,0,0,1);
  for(let k=0;k<31;k++){
   const t=66+k*6;
   const band=(l,r,c,e)=>quad(ground(l,t+6),ground(r,t+6),ground(r,t),ground(l,t),c,e);
   band(-14,14,k%3?stone:pale,stone);
   for(const side of [-1,1]){
    const a=side*14,b=side*16,c=side*26;
    band(a,b,ash,deep);
    band(b,c,lawn,shade);
    if(k%3===0){
     const [x,y,z]=ground(side*20,t+2);
     beds.push([1120,x,y,z,1,0,6+k%4,'avenue']);
    }
   }
  }
  for(const side of [-1,1])for(let i=0;i<5;i++){
   const [x,y,z]=ground(side*(25+i*16),69);
   beds.push([1120,x,y,z,Math.cos(3.44),-Math.sin(3.44),14,'base']);
  }
  const village=site(-24,367,-.55);
  for(let k=0;k<5;k++){
   const w=88+3.6*k,d=60+3.6*k;
   box(0,-6,0,w,8.52-.71*k,d,k%2?stone:ash);
   box(0,2.52-.71*k,0,w+.14,.088,d+.14,stone);
  }
  for(const side of [-1,1]){
   for(const [a,b] of [[46,21],[48,25],[50,11]]){
    const [x,z]=village(a,side*b);
    beds.push([1710,x,height(-24,367)+1.31-(a-46)*.32,z,Math.sin(-.55),Math.cos(-.55),10,'base']);
   }
   for(const x0 of [10,27,39]){
    const [x,z]=village(side*x0,35);
    beds.push([1750,x,height(-24,367)+.49,z,Math.cos(-.55),-Math.sin(-.55),11,'base']);
   }
  }
 }
 function edges(){
  grounds();
  promenade();
  for(let s=32;s<length-12;s+=18){
   if((s>1302&&s<1446)||(s>2811&&s<2930)||(s>2120&&s<2425))continue;
   const f=frame(s);
   for(const side of [-1,1]){
    const court=s>1045&&s<1248&&side>0;
    const hanok=s>1560&&s<1880&&side<0;
    const off=court?18.6:hanok?16.4:13.76;
    const [x,,z]=section(f,side,off,0);
    if(waterAt(x,z)||doors.some(([a,b])=>(x-a)**2+(z-b)**2<48))continue;
    if(hanok){
     // Granite plinth, clay render and a low tiled coping. Gaps frame the gates.
     if((s>1705&&s<1748)||s>1835)continue;
     align(x,f.y,z,f.tx,f.tz);
     box(0,-1.6,0,.57,2.21,15,ash);
     box(0,.61,0,.46,.87,15,tint(0xd5bd96));
     for(const k of [-7.38,0,7.38])box(0,.54,k,.51,1.02,.27,tint(0x78513b));
     box(0,1.48,0,.87,.135,15.28,slate);
     box(0,1.615,0,.56,.105,15.2,deep);
     box(0,1.72,0,.17,.12,15.23,slate);
     planter(s,x+.96*f.rx,f.y+.12,z+.96*f.rz,f.tx,f.tz,7,.28,'pine');
    }else if(court||s%54!==14){
     planter(s,x,f.y+.09,z,f.tx,f.tz,court?10:7.7,court?.38:.48,court?'plaza':'edge');
    }
   }
  }
 }
 return {terrace,edges,beds};
}
