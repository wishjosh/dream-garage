// Original race-scale landmarks, moved back from the driving corridor.
// Coordinates are metres east and south in each plan's local frame.
export function landmarks(T,scene,track,kit){
 if(!['tour','rhythm','circuit','valparaiso','braking','marrakech'].includes(track.city))return;
 const PI=Math.PI,TAU=2*PI, height=track.height, forms=[[],[]], palette=new Map(), sights=[];
 const cube=new T.BoxGeometry(), round=new T.CylinderGeometry(1,1,1,18);
 const v=(...a)=>new T.Vector3(...a),up=v(0,1,0),o=new T.Object3D();
 const stone=0xdfd4b8,white=0xfff8ed,coal=0x222d3c,glass=0x244355,gold=0xe7ac47,red=0xb43b2c,copper=0x367469;
 function shape(g,x,y,z,w,h,d,color,rot=0,lit=false){
  o.position.set(x,y,z);o.scale.set(w,h,d);
  if(typeof rot==='number')o.rotation.set(0,rot,0);else o.quaternion.copy(rot);
  o.updateMatrix();forms[+lit].push([g,o.matrix.clone(),color]);
 }
 function box(x,y,z,w,h,d,c,a=0,lit=false){shape(cube,x,y,z,w,h,d,c,a,lit)}
 function drum(x,y,z,r,h,c,n=18,rt=r,lit=false){
  shape(n===18&&rt===r?round:new T.CylinderGeometry(rt/r,1,1,n),x,y,z,r,h,r,c,0,lit);
 }
 function strut(a,b,width,c,lit=false){
  const p=v(...a),q=v(...b),m=p.clone().lerp(q,.5),length=p.distanceTo(q);
  if(length<.01)return;
  shape(cube,m.x,m.y,m.z,width,length,width,c,new T.Quaternion().setFromUnitVectors(up,q.sub(p).normalize()),lit);
 }
 function ball(x,y,z,r,c,ys=1,lit=false){
  shape(new T.SphereGeometry(1,18,12),x,y,z,r,r*ys,r,c,0,lit);
 }
 function site(x,z,r,fn,view,water=false){
  for(let j=0;j<=44;j++){
   const radius=j?Math.ceil(j/11)*6:0,angle=j*TAU/11;
   const a=x+Math.sin(angle)*radius,b=z+Math.cos(angle)*radius;
   if(!kit.clear(a,b,r,water))continue;
   kit.reserve(a,b,r);
   const y=height(a,b);
   fn(a,Math.max(y,track.sea),b);
   if(view!==undefined)sights.push([a,b,view]);
   return;
  }
 }
 function sides(x,y,z,r,fn){
  for(let i=0;i<4;i++){
   const a=i*PI/2;
   fn((u,h,w,l,c,d=.3,offset=0,lit=false)=>box(x+u*Math.cos(a)+(r+offset)*Math.sin(a),y+h,z-u*Math.sin(a)+(r+offset)*Math.cos(a),w,l,d,c,a,lit),a);
  }
 }
 function clock(x,y,z,r){
  for(let j=0;j<4;j++){
   const a=j*PI/2,pt=(dx,dy,dist)=>[x+Math.sin(a)*dist+dx*Math.cos(a),y+dy,z+Math.cos(a)*dist-dx*Math.sin(a)];
   for(let i=0;i<2;i++)shape(round,...pt(0,0,r+.2+i*.14),r*(i?.64:.73),.22,r*(i?.64:.73),i?coal:gold,new T.Quaternion().setFromEuler(new T.Euler(PI/2,a,0,'YXZ')));
   for(let i=0;i<12;i++){
    const b=i*PI/6;strut(pt(Math.sin(b)*r*.49,Math.cos(b)*r*.49,r+.51),pt(Math.sin(b)*r*.59,Math.cos(b)*r*.59,r+.51),.14,gold);
   }
   for(const [u,vv] of [[.45,.21],[-.27,.18]])strut(pt(0,0,r+.55),pt(u*r,vv*r,r+.55),.19,white);
  }
 }
 if(track.city==='tour'){
  site(-48,132,17,(x,y,z)=>{
   const brick=0x9f765a;
   for(const [base,h,r] of [[-7,42,9.2],[35,32,7.7]]){
    box(x,y+base+h/2,z,2*r,h,2*r,brick);
    for(const l of [base+5,base+h-3,base+h])box(x,y+l,z,2*r+2,1,2*r+2,stone);
    sides(x,y,z,r,F=>{
     for(const u of [-r,r]){F(u,base+h/2,2,h,stone,2);F(u,base+h+1,1.45,5,brick,1.6)}
     for(let j=-2;j<=2;j++){
      const u=j*r*.32;
      F(u,base+h*.49,1.72,h*.42,coal,.4,.15);
      F(u,base+h*.73,1.02,h*.07,coal,.4,.15);
      F(u,base+h*.47,.22,h*.49,stone,.4,.36);
     }
     for(let j=-5;j<=5;j++)F(j*r/5,base+h+1,.45,2,stone,.55);
    });
   }
   clock(x,y+28,z,9.55);
   for(let i=0;i<8;i++){
    const a=TAU*i/8,X=x+Math.sin(a)*6.4,Z=z+Math.cos(a)*6.4;
    drum(X,y+77,Z,1.17,21,stone,8);drum(X,y+90,Z,1.4,8,coal,8,.06);
   }
   drum(x,y+76,z,4.3,18,coal,8);drum(x,y+86,z,7.3,2,stone,8);
   drum(x,y+96,z,7,18,0x394556,8,.18);drum(x,y+106,z,.2,5,gold);ball(x,y+108,z,.64,gold);
  },1310);
  // A low masonry arch and slim iron parapets spanning the eastern canal.
  site(392,47,21,(x,y,z)=>{
   const base=track.sea+.3;
   for(let j=-17;j<=17;j++){
    const h=Math.sqrt(Math.max(0,1-(j/10)**2))*4;
    box(x+j,base+(5+h)/2,z,1.03,5-h,5.8,0x9d573e);
    if(j%2===0)for(let side of [-1,1])box(x+j,base+5.9,z+side*2.82,.14,1.8,.14,coal);
   }
   box(x,base+5.05,z,35,.3,6.4,stone);
   for(let side of [-1,1])box(x,base+6.8,z+side*2.82,35,.16,.15,coal);
  },634,true);
 }
 if(track.city==='rhythm'){
  site(-84,108,19,(x,y,z)=>{
   box(x,y+8,z,19,25,22,0xf7e3a7);
   for(const dx of [-7,7]){
    const X=x+dx;
    box(X,y+17,z+8,8.5,40,8.5,white);clock(X,y+30,z+8,4.28);
    sides(X,y,z+8,4.3,F=>{for(const u of [-2,0,2])F(u,22,.88,5,glass)});
    for(const v of [14,18,26,34,36])box(X,y+v,z+8,9.2,.8,9.2,0xe2be86);
    drum(X,y+38,z+8,6,4,copper,8,3);
    ball(X,y+42,z+8,4.6,copper,1.14);
    drum(X,y+50,z+8,3.4,11,copper,12,.17);ball(X,y+56,z+8,.78,gold);
   }
   drum(x,y+24,z-6,10,6,white);ball(x,y+27,z-6,10,copper,.86);
  },520);
  // Raised gondola cable. Clearance refers to all frames under the span.
  const A=[-182,-57],B=[247,-384];
  if([A,B].every(([x,z])=>kit.clear(x,z,10))){
   const top=Math.max(...track.frames.map(f=>f.y))+31,point=(t,j=0)=>[A[0]+(B[0]-A[0])*t+j,top+29*t-7*Math.sin(PI*t),A[1]+(B[1]-A[1])*t+j];
   for(const i of [0,1]){
    const [x,y,z]=point(i),base=height(x,z);
    kit.reserve(x,z,10);drum(x,(base+y)/2-1,z,2.1,y-base+4,0x82909a,10,1);
    box(x,y,z,17,1.6,2,coal,-PI/4);
   }
   for(let j of [-3,3]){
    for(let i=0;i<28;i++)strut(point(i/28,j),point((i+1)/28,j),.14,coal);
    for(let i=0;i<6;i++){
     const [x,y,z]=point(.06+i*.16+(j>0?.06:0),j);
     box(x,y-1.5,z,.22,3,.22,coal);box(x,y-5,z,5.4,4.1,4.1,red,.72);box(x,y-4.55,z,5.5,2.2,4.2,glass,.72);box(x,y-2.91,z,5.66,.32,4.3,white,.72);
    }
   }
  }
 }
 if(track.city==='circuit'){
  site(135,-460,74,(x,y,z)=>{
   const mesh=new T.Mesh(new T.SphereGeometry(68,64,40),new T.ShaderMaterial({
    vertexShader:`varying vec3 v;void main(){v=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;
    void main(){
     vec3 n=normalize(v);
     float band=n.y+.17*sin(6.*n.z+3.*n.y)+.14*cos(9.*n.x);
     float beam=cos(15.*band);
     vec3 c=mix(vec3(.018,.01,.19),vec3(.035,.83,1.),smoothstep(.08,1.,beam));
     c=mix(c,vec3(1.,.10,.36),smoothstep(-.2,1.,sin(7.*band+2.*n.x)));
     c+=vec3(1.,.65,.2)*pow(abs(cos(9.*band)),24.);
     c*=.89+.10*cos(n.y*280.);
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
    }`
   }));
   mesh.position.set(x,y+55,z);mesh.name='Strip • ribbon light sphere';scene.add(mesh);
   drum(x,y+1,z,52,14,coal,48);
  },3020);
  for(const [X,Z,p,r,c] of [[-706,-77,1260,46,0xffb542],[-836,38,1140,33,0xe65ad2],[-403,-395,66,49,0x66dfef]]){
   site(X,Z,r,(x,y,z)=>{
    const h=r*2.4;
    for(let i=0;i<3;i++){
     const a=i*TAU/3,at=(s,u)=>[x+Math.sin(a)*s,y+u,z+Math.cos(a)*s];
     box(...at(r*.38,h/2-3),r*.35,h+6,r*.83,glass,a);
     for(let t=2;t<h;t+=4){
      box(...at(r*.38,t),r*.36,.95,r*.84,0xceab85,a);
      if(t%12===2)box(...at(r*.38,t+1),r*.362,.75,r*.842,c,a,true);
     }
     for(const u of [0,r*.78])box(...at(u,h/2),r*.385,h+2,1.3,c,a,true);
     box(...at(r*.38,h),r*.38,2,r*.85,c,a,true);
    }
    drum(x,y+h+6,z,5,13,coal);drum(x,y+h+16,z,4,22,c,10,.2,true);
   },p);
  }
 }
 if(track.city==='braking'){
  site(402,-469,98,(x,y,z)=>{
   // A saddle-shaped roof with a translucent blue inner tier, open to the sky.
   const pt=(a,r,h)=>[x+Math.sin(a)*r,y+h,z+Math.cos(a)*r*.88];
   const crest=a=>43+6*Math.cos(2*a);
   for(let i=0;i<88;i++){
    const a=TAU*i/88,b=TAU*(i+1)/88,h=crest(a);
    box(...pt(a,77,12),6.4,44,5,glass,a);
    strut(pt(a,73,1),pt(a,92,h),1.26,white);
    strut(pt(a,92,h),pt(a,67,h-1),1.4,white);
    strut(pt(a,92,h),pt(b,92,crest(b)),2.5,white);
    strut(pt(a,68,h),pt(b,68,crest(b)),1.8,white);
    for(let j=0;j<10;j++){
     const t=j/10;
     strut(pt(a,76+16*t,4+t*(h-4)),pt(b,76+16*t,4+t*(crest(b)-4)),j<3?1.45:3.35,j<3?0x9db9ca:0xe7e8df);
    }
   }
  },560);
  site(-569,-803,18,(x,y,z)=>{
   box(x,y+2,z,25,12,15,white);
   box(x,y+8,z,26,1,16,coal);
   for(let i=0;i<6;i++)box(x,y+10+i*4,z,10-i*.36,4,10-i*.36,i%2?white:red);
   box(x,y+34,z,11,.85,11,coal);
   drum(x,y+37,z,3,5,0xffc969,12,3,true);drum(x,y+41,z,4.5,3,red,16,.42);
   drum(x,y+44,z,.12,4,coal);
   sides(x,y,z,5,F=>{for(let j=0;j<4;j++)F(0,11+j*6,1.65,2.6,coal,.4,-j*.25)});
  },2800);
 }
 if(track.city==='valparaiso'){
  for(const [X,Z,view] of [[-218,-396,2340],[-126,-325,2760],[-24,-216,20],[50,-140,122]]){
   site(X,Z,23,(x,y,z)=>{
    const P=(u,h,d)=>[x+.707*(u+d),y+h,z+.707*(u-d)];
    box(...P(0,-1,0),34,5,33,0x717f88,-PI/4);
    for(const u of [-9,9]){
     for(const d of [-8,8]){
      strut(P(u,1,d),P(u,29,d*.5),2.4,0xe25e36);
      strut(P(u,1,d),P(u,29,-d*.5),.85,white);
      box(...P(u,2,d),4,4,7,coal,-PI/4);
     }
     strut(P(u,29,-13),P(u,29,49),2.35,0xff8834);
     strut(P(u,29,-9),P(u,49,3),1.75,white);
     strut(P(u,29,12),P(u,49,3),1.75,white);
     for(const d of [28,48])strut(P(u,49,3),P(u,29,d),.26,coal);
    }
    for(const d of [-12,9,27,48])strut(P(-10,29,d),P(10,29,d),1.8,red);
    box(...P(0,31,-8),18,7,8,glass,-PI/4);
    for(const u of [-5,5])strut(P(u,29,22),P(u,13,22),.23,coal);
    box(...P(0,12,22),14,5,5,0x1c74a3,-PI/4);
   },view);
  }
  // Steep paired rails, a painted carriage and a pulley house.
  site(-82,194,81,(x,y,z)=>{
   const base=height(x,z-70),rise=Math.max(26,height(x,z+70)-base);
   const rail=(u,t,h)=>[x+u,base+5+t*rise+h,z-70+t*140];
   for(let j=0;j<=28;j++){
    const t=j/28,top=rail(0,t,0);
    for(let u of [-3,3])strut([x+u,height(x+u,top[2])-3,top[2]],rail(u,t,0),1,coal);
    box(...top,9,.65,1.2,0x673c27);
   }
   for(let u of [-3,-1,1,3])strut(rail(u,0,0),rail(u,1,0),.43,white);
   for(const t of [.26,.72]){
    const u=t<.5?-2:2;
    box(...rail(u,t,2.8),4,4.3,9,t<.5?red:gold);box(...rail(u,t,3.3),4.1,1.8,9.1,glass);
    box(...rail(u,t,5),4.5,.5,9.8,white);
   }
   box(...rail(0,.98,0),14,17,12,red);box(...rail(0,.98,8),16,1,14,white);
  },2020);
 }
 if(track.city==='marrakech'){
  const clay=0xc4744d,sand=0xf1bd7c,tile=0x118880;
  site(77,-120,17,(x,y,z)=>{
   box(x,y+25,z,15,62,15,clay);
   sides(x,y,z,7.5,F=>{
    for(let j=0;j<5;j++)for(let u of [-3.6,0,3.6]){
     F(u,9+j*9,2.92,6.8,sand);F(u,8.6+j*9,2.28,5.46,0x833f2e,.35,.22);
     F(u,8.86+j*9,.96,4.15,coal,.35,.36);
    }
    for(let i=-7;i<=7;i++)F(i,52.2,.88,2.9,i%2?tile:white,.4);
    for(let i=-3;i<=3;i++)F(i*2.1,56.65,1.45,2.5,sand,1.3);
   });
   for(const h of [49,54.8])box(x,y+h,z,16,.75,16,sand);
   box(x,y+61,z,7,12,7,sand);box(x,y+66,z,7.65,1.7,7.65,tile);
   ball(x,y+67,z,3.72,sand);drum(x,y+73,z,.21,9,gold);
   for(let j=0;j<3;j++)ball(x,y+71+j*2.52,z,1.57-j*.35,gold);
  },746);
  for(const [X,Z,view] of [[-384,-131,1640],[-148,270,1290],[224,-327,431]]){
   site(X,Z,30,(x,y,z)=>{
    for(const side of [-1,1]){
     box(x+side*16,y+3,z,22,18,4,clay);
     box(x+side*12,y+5,z,8,22,9,clay);
     box(x+side*12,y+15,z,9,1,10,sand);
     for(let j=-1;j<=1;j++)box(x+side*12+j*3,y+16.7,z,1.6,2,9,clay);
     for(let j=0;j<5;j++)box(x+side*(17+j*2),y+12,z,1.3,2,4,clay);
    }
    for(let j=-10;j<=10;j++){
     const h=4.3+Math.sqrt(Math.max(0,25-j*j/4));
     box(x+j*.5,y+(h+14)/2,z,.52,14-h,4,clay);
     box(x+j*.5,y+h,z,.52,1,4.6,j%2?white:sand);
    }
    box(x,y+12,z,15,1,5,tile);box(x,y+14,z,18,1,6,sand);
   },view);
  }
 }
 // Low foreground buffer along the best approach, set before local houses.
 for(const [x,z,s] of sights){
  const f=track.frames[Math.floor(s*track.frames.length/track.length)];
  const count=Math.ceil(Math.hypot(x-f.x,z-f.z)/13);
  for(let i=1;i<count;i++)kit.reserve(f.x+(x-f.x)*i/count,f.z+(z-f.z)*i/count,6);
 }
 // Merge opaque and luminous components separately; no per-window draw calls.
 for(const [index,list] of forms.entries()){
  if(!list.length)continue;
  const vertices=[],colors=[],normals=[],indices=[],p=v(),N=new T.Matrix3();
  for(const [geo,m,c] of list){
   if(!palette.has(c))palette.set(c,new T.Color(c));
   const rgb=palette.get(c),{position,normal}=geo.attributes,offset=vertices.length/3;
   N.getNormalMatrix(m);
   for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).applyMatrix4(m);vertices.push(p.x,p.y,p.z);
    p.fromBufferAttribute(normal,i).applyNormalMatrix(N);normals.push(p.x,p.y,p.z);
    colors.push(rgb.r,rgb.g,rgb.b);
   }
   for(const i of geo.index.array)indices.push(i+offset);
  }
  const geo=new T.BufferGeometry();
  for(const [key,values] of Object.entries({position:vertices,normal:normals,color:colors}))geo.setAttribute(key,new T.Float32BufferAttribute(values,3));
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,index?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):new T.MeshLambertMaterial({vertexColors:true}));
  mesh.name='Landmarks • '+track.city+(index?' • illumination':'');mesh.castShadow=!index;mesh.receiveShadow=!index;scene.add(mesh);
 }
}
