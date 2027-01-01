import * as T from '../vendor/three.module.js';
import {seeded} from '../course-scenery.mjs?v=marina-cups-1';

// Feathered leaflets share a cutout texture. The central rib, bend and twist
// belong to each individual frond so the silhouette changes as a car passes.
function palmTexture(random){
 const canvas=document.createElement('canvas');
 canvas.width=192;canvas.height=512;
 const ctx=canvas.getContext('2d');
 for(const side of [-1,1])for(let k=0;k<72;k++){
  const t=k/72,y=t*470,width=(70+23*random())*Math.pow(Math.sin(t*Math.PI),.47);
  const end=side*width+96,drop=28+36*random();
  ctx.fillStyle=['#829c44','#91a83f','#709438','#54742c','#ced96e'][Math.floor(random()*5)];
  ctx.beginPath();ctx.moveTo(95,y);
  ctx.quadraticCurveTo(96+side*width*.55,y+8,end,y+drop);
  ctx.quadraticCurveTo(96+side*width*.61,y+19,97,y+10);ctx.fill();
 }
 ctx.fillStyle='#a7b457';ctx.beginPath();ctx.moveTo(92,0);ctx.lineTo(100,0);
 ctx.lineTo(96,512);ctx.fill();
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
 return texture;
}

// North quay outside the barriers of Republic Boulevard. The water and the
// hills meet the same horizon from the grid, the final corner and the pits.
export function addWaterfront(scene,track,{night}){
 const random=seeded(726),uniforms={elapsed:{value:0},dusk:{value:+night}};
 const sea=new T.Mesh(new T.PlaneGeometry(2000,800),new T.ShaderMaterial({
  uniforms,
  vertexShader:`varying vec3 world;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`varying vec3 world;
   uniform float elapsed,dusk;
   void main(){
    vec3 p=world-cameraPosition;float d=length(p);
    float t=elapsed*.85;
    float swell=sin(p.y+world.x*.32+sin(world.z*.19+t)+t*.4);
    float wave=sin(world.z*1.36+swell*1.9-t)*sin(world.x*.43+world.z*.51+t*.63);
    float ripple=sin(world.x*2.21+world.z*4.8+2.*swell+t);
    float bright=smoothstep(.85,1.3,wave+.45*ripple);
    vec3 c=mix(vec3(.055,.19,.23),vec3(.13,.245,.32),smoothstep(16.,85.,d));
    c+=.045*swell+.04*wave;
    c=mix(c,vec3(.54,.70,.78),smoothstep(35.,410.,d));
    vec3 lights=vec3(.024,.046,.105)+.018*wave+.014*swell;
    gl_FragColor=vec4(mix(c,lights,dusk)+bright*mix(.24,.094,dusk)*(1.-smoothstep(65.,210.,d)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }));
 sea.rotation.x=-Math.PI/2;sea.position.set(0,-.12,-697.85);
 sea.name='North quay • ocean';scene.add(sea);

 // Four shared draws: sea, coloured surfaces, shore fixtures and leaves.
 const blocks=[],solid=[],ink=[],fronds=[],colours=[],uv=[],tint=new T.Color();
 function block(x,y,z,w,h,d,color){
  blocks.push({x,y,z,w,h,d,color});
 }
 function face(a,b,c,color){
  solid.push(...a,...b,...c);
  tint.set(color);
  for(let i=0;i<3;i++)ink.push(tint.r,tint.g,tint.b);
 }
 function panel(a,b,c,d,color){
  face(a,b,c,color);face(a,c,d,color);
 }
 // Layered headlands. The closer ridge reveals an uneven rocky shoreline.
 for(const [cx,cz,span,peak,hue] of [[-310,-547,174,52,0x8096aa],[10,-675,215,62,0x9ab1bc],
  [242,-545,178,52,0x738d97],[360,-455,115,42,0x718e92],[-33,-442,79,21,0x60817a]]){
  let prev;
  for(let i=0;i<=70;i++){
   const f=i/70,curve=Math.sin(f*Math.PI),x=cx+(2*f-1)*span;
   const h=peak*Math.pow(curve,.7)*(.78+.17*Math.sin(17*f)+.05*Math.sin(32*f)+.06*random());
   const base=[x,-.4,cz+32*curve],toe=[x,h*.21,cz+21*curve],top=[x,h,cz];
   if(prev){
    panel(prev.base,base,toe,prev.toe,tint.set(hue).multiplyScalar(.79+.055*random()));
    panel(prev.toe,toe,top,prev.top,tint.set(hue).multiplyScalar(.97+.046*random()));
   }
   prev={base,toe,top};
  }
 }
 // Hull, cabin, mast, two curved sails and a stripe under the boom.
 for(const [x,z,k,dir] of [[-237,-362,.92,1],[-86,-336,.8,-1],[-9,-390,1.45,1],
  [32,-343,1,1],[126,-365,1.35,-1],[161,-327,.72,1],[225,-397,1.48,1]]){
  const at=(u,y,v=0)=>[x+dir*u*k,y*k-.12,z+v*k];
  panel(at(-5,.94),at(-4,.01),at(4,.01),at(6,1.13),0xf2eee0);
  block(x,.89*k,z,7*k,.16*k,1.7*k,0x305674);
  block(x,1.21*k,z,3*k,.48*k,1.4*k,0xe9eadb);
  block(x,6.55*k,z,.098*k,13.2*k,.098*k,0x837e6c);
  for(const [side,h,w] of [[-1,13,4.5],[1,11.2,5.2]]){
   const p=(f,t)=>at(side*(.16+w*f*(1-t)),2+f*.33+(h-2-f*.33)*t,Math.sin(f*Math.PI)*.96*(1-t));
   for(let i=0;i<5;i++){
    const a=i/5,b=(i+1)/5;
    panel(p(a,0),p(b,0),p(b,.07),p(a,.07),side<0?0x3b7c9b:0xeee9d7);
    face(p(a,.07),p(b,.07),p(0,1),i%3===0?0xf5efdc:0xfffdf2);
   }
  }
 }
 // Stone promenade. Keep the rail slender enough to see the water at driver height.
 block(-70,-.075,-294,660,.38,8,0xc6bfb0);
 for(const z of [-290.28,-297.7])block(-70,.13,z,660,.08,.42,0xe6e0ce);
 block(-70,.98,-297.36,660,.06,.07,0x536465);
 block(-70,.51,-297.36,660,.035,.04,0x647171);
 for(let x=-399;x<260;x+=3.6)block(x,.54,-297.36,.06,.91,.06,0x56696c);
 for(let x=-320;x<217;x+=39){
  for(const d of [-.8,.8])block(x+d,.32,-296.4,.13,.4,.55,0x4e544f);
  for(let i=0;i<4;i++)block(x,.55,-296.62+.15*i,2.24,.085,.13,0x9b673f);
  block(x,.79,-296.7,2.24,.45,.085,0x9b673f);
 }
 function palm(x,z,height){
  const lean=2.7*random()-1.35,bend=1.65*random()-.8;
  const axis=t=>[x+lean*t*(2-t),height*t+.12,z+bend*t*t];
  const ring=(i,angle)=>{
   const t=i/26,r=.21-.108*t+.124*Math.exp(-t*28)+(i%2)*.013;
   const [x,y,z]=axis(t);
   return [x+r*Math.cos(angle),y,z+r*Math.sin(angle)];
  };
  for(let i=0;i<26;i++){
   const bark=[0x73624c,0x8a785f,0x82705c,0x968064][Math.floor(random()*4)];
   for(let n=0;n<7;n++){
    const a=n*Math.PI*2/7,b=(n+1)*Math.PI*2/7;
    panel(ring(i,a),ring(i+1,a),ring(i+1,b),ring(i,b),bark);
   }
  }
  const [cx,cy,cz]=axis(1);
  for(let j=0;j<18;j++){
   const a=j*2.4+random()*.25,level=j/17,spread=2.2+Math.sin(Math.PI*level)*1.45+random()*.64;
   const lift=.65+level*2.7,fall=3.25-level*1.65+random()*.42;
   const colour=new T.Color().setScalar(.48+.7*level+random()*.33);
   function vertex(t,side){
    const u=t*spread,v=side*(.24+spread*.096)*(.58+.68*Math.sin(Math.PI*t));
    fronds.push(cx+Math.cos(a)*u-Math.sin(a)*v,cy+t*(lift-t*fall)+v*(.18+.53*t),cz+Math.sin(a)*u+Math.cos(a)*v);
    uv.push(side>0?1:0,1-t);
    colours.push(colour.r,colour.g,colour.b);
   }
   for(let n=0;n<5;n++){
    const t=n/5,b=(n+1)/5;
    vertex(t,-1);vertex(b,-1);vertex(b,1);
    vertex(t,-1);vertex(b,1);vertex(t,1);
   }
  }
 }
 for(let i=0;i<38;i++){
  const x=-331+i*14.1+random()*3;
  if(Math.abs(x+123)<5)continue;
  palm(x,-293.8-random(),6.5+random()*3.1);
 }
 const furniture=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),blocks.length);
 const matrix=new T.Matrix4();
 blocks.forEach(({x,y,z,w,h,d,color},i)=>{
  furniture.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
  furniture.setColorAt(i,tint.set(color));
 });
 furniture.name='North quay • promenade';furniture.receiveShadow=true;scene.add(furniture);
 function batch(name,points,colors,texture){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  if(texture)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,
   ...(texture?{map:texture,alphaTest:.36,emissive:0x324714}: {})});
  const mesh=new T.Mesh(geo,material);
  mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  return material;
 }
 batch('North quay • headlands, sails and palm trunks',solid,ink);
 const leaves=batch('North quay • palm fronds',fronds,colours,palmTexture(random));
 function set(on){uniforms.dusk.value=+on;leaves.emissiveIntensity=on?.04:1.12;}
 set(night);
 return {set,tick(dt){uniforms.elapsed.value+=dt;}};
}
