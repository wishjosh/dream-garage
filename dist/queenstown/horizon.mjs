// Original, non-surveyed backdrop. The track and shore are built separately.
// All three ridges share one draw call. Heights and 3-D relief are stable
// in world coordinates as the car moves through the basin.
const TAU=Math.PI*2;
const clamp=x=>Math.min(1,Math.max(0,x));
function rand(x,y=0){
 let a=Math.imul(x,71342719)^Math.imul(y,1192969);
 a=Math.imul(a^(a>>>16),0x45d9f3b);
 a=Math.imul(a^(a>>>16),0x45d9f3b);
 return ((a^(a>>>16))>>>0)/4294967296;
}
function ridge(u,n,seed){
 const f=u*n,i=Math.floor(f),t=f-i;
 return (1-t)*rand(i%n,seed)+t*rand((i+1)%n,seed);
}
function grain(T){
 const a=new Uint8Array(256*256*4);
 for(let i=0;i<a.length;i++)a[i]=rand(i,132)*256;
 const map=new T.DataTexture(a,256,256);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;
 map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;
 map.needsUpdate=true;
 return map;
}

function mountains(T,noise){
 const points=[],uv=[],attrib=[],idx=[];
 // radius at the toe, range depth, mean crest, sectors, and radial samples
 for(const [j,[inner,depth,high,N,M]] of [[1450,540,280,320,12],[2050,900,780,480,16],[3120,1500,1480,672,18]].entries()){
  const start=points.length/3;
  for(let m=0;m<=M;m++){
   const v=m/M;
   for(let k=0;k<=N;k++){
    const u=k/N,a=u*TAU;
    const seed=105*j+14;
    const n=(f,i)=>ridge(u,f,seed+i);
    const base=n(7,1),spur=n(17,2),crag=n(43,4),boulder=n(109,5),scree=n(203,6);
    const profile=.36+.57*base+.31*spur+.19*crag+.112*boulder+.055*scree;
    const toe=180*(1-v)*n(11,11);
    const gully=1-Math.abs(2*crag-1);
    const r=inner+toe+v*depth+v*(.8-spur)*depth*.18+v*(1-v)*depth*(.25*gully+.1*boulder);
    const bias=.075*Math.sin(a*11+v*4.8)*Math.sin(v*Math.PI);
    const ang=a+bias*.175;
    const crest=.85+.08*n(23,8);
    const ramp=1-Math.abs(1-v/crest)*(v>crest?2.8:1);
    const local=rand(k%N,m+seed)-.5;
    const channel=(.19*crag+.13*boulder+.075*scree-.21)*Math.sin(Math.PI*v);
    const h=high*(profile*Math.max(0,ramp)**1.32+channel+local*.028*ramp)-22;
    points.push(r*Math.sin(ang),h*.64,r*Math.cos(ang));
    uv.push(u*(16+13*j)+.14*v,v*2+h*.001);
    attrib.push(j,crag,v);
    if(k<N&&m<M){
     const i=start+m*(N+1)+k;
     idx.push(i,i+N+1,i+1, i+1,i+N+1,i+N+2);
    }
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('massif',new T.Float32BufferAttribute(attrib,3));
 geo.setIndex(idx);geo.computeVertexNormals();
 const mat=new T.ShaderMaterial({
  uniforms:{grain:{value:noise}},toneMapped:false,
  vertexShader:`
   attribute vec3 massif;
   varying vec3 norm,info;
   varying vec2 vUv;
   varying float height;
   void main(){
    norm=normal;info=massif;vUv=uv;height=position.y/.64;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform sampler2D grain;
   varying vec3 norm,info;
   varying vec2 vUv;
   varying float height;
   void main(){
    vec3 n=normalize(norm);
    vec3 noise=texture2D(grain,vUv*vec2(.83,.36)).rgb-.5;
    float ridge=texture2D(grain,vUv*vec2(.22,.08)).g-.5;
    float grit=noise.x+.64*noise.z+ridge;
    float sun=clamp(dot(n,normalize(vec3(-.60,.85,-.32)))+.25*grit,0.,1.);
    float treeLine=smoothstep(120.,580.,height+grit*130.+(1.-n.y)*360.);
    vec3 woods=mix(vec3(.024,.078,.071),vec3(.125,.18,.076),sun);
    vec3 schist=mix(vec3(.067,.095,.142),vec3(.36,.305,.235),sun);
    vec3 color=mix(woods,schist,treeLine)*(.94+grit*.29+.13*info.y);
    float line=height+(n.y-.7)*540.+grit*168.+120.*ridge;
    float snow=smoothstep(820.,960.,line);
    color=mix(color,mix(vec3(.46,.61,.77),vec3(1.,.99,.97),sun),snow);
    float haze=.047+.112*info.x+.135*(1.-info.z);
    gl_FragColor=vec4(mix(color,vec3(.37,.64,.86),haze*(1.-snow*.5)),1.);
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.Mesh(geo,mat);
 mesh.name='Queenstown • glacial ridges';
 return mesh;
}

function lake(T,noise){
 const mat=new T.ShaderMaterial({
  uniforms:{grain:{value:noise},phase:{value:0}},toneMapped:false,
  vertexShader:`
   varying vec3 p;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 p;
   uniform float phase;
   uniform sampler2D grain;
   void main(){
    vec3 eye=cameraPosition-p;
    float d=length(eye);
    eye/=max(.1,d);
    vec2 uv=p.xz*vec2(.0013,.006);
    float wave=texture2D(grain,uv+vec2(.003,.009)*phase).x-.5;
    wave+=texture2D(grain,uv.yx*vec2(.46,.79)+vec2(-.006,.002)*phase).y-.5;
    float ripple=texture2D(grain,uv*vec2(.16,.08)).z-.5;
    float mirror=clamp(1.-6.*eye.y+.9*wave+.15*ripple,0.,1.);
    vec3 turquoise=mix(vec3(.017,.36,.389),vec3(.003,.315,.402),smoothstep(0.,340.,d));
    vec3 reflection=mix(vec3(.47,.75,.94),vec3(.065,.126,.157),mirror);
    vec3 water=mix(turquoise,reflection,.3+.18*mirror)+vec3(.093,.134,.151)*(wave*.5+ripple*.3);
    water+=.59*smoothstep(.59,.84,wave);
    gl_FragColor=vec4(mix(water,vec3(.28,.68,.86),.18*smoothstep(90.,1500.,d)),1.);
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(4900,4900),mat);
 mesh.rotation.x=-Math.PI/2;
 mesh.name='Lake Wakatipu • wind ripples';
 mesh.onBeforeRender=()=>{mat.uniforms.phase.value=(performance.now()/1000)%1000};
 return mesh;
}

function yachts(T){
 const points=[],colors=[];
 for(const [x,z,angle,size] of [[-326,596,.51,1.16],[-398,664,-.46,.83],[-76,751,-.12,1.21],[215,650,.6,1.3],[406,727,-.44,1],[-712,188,.51,1.13]]){
  const sw=Math.sin(angle)*size,cw=Math.cos(angle)*size;
  function face(color,...verts){
   const c=new T.Color(color);
   for(const i of verts.length===4?[0,1,2,0,2,3]:[0,1,2]){
    let [a,b,h=0]=verts[i];
    points.push(x+cw*a+sw*h,b*size,z-sw*a+cw*h);
    colors.push(c.r,c.g,c.b);
   }
  }
  for(const side of [-1,1]){
   face(0xf9f5e8,[-4.7,1.5,1.21*side],[4.3,1.5,.8*side],[3,.04,.68*side],[-3.8,.04,.84*side]);
   face(0xf9f5e8,[4.3,1.5,.8*side],[6.1,1.88],[3,.04,.68*side]);
   face(0x185580,[-4.5,1.27,1.23*side],[4.3,1.27,.83*side],[4.22,.87,.83*side],[-4.4,.87,1.2*side]);
  }
  face(0xadb9be,[-.1,1.47],[.1,1.47],[.09,15.6],[-.09,15.6]);
  face(0xfffcf2,[-.16,15.5],[-4.84,2.7,1.1],[-.16,2.96]);
  face(0xdce9ee,[.28,13.7],[.4,2.94],[5.77,2.02,-1.2]);
  face(0xf96f37,[-.12,15.6],[-.12,14.6],[-2.48,15.12]);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
 mesh.name='Wakatipu • regatta';
 return mesh;
}

export function makeWater(T){return lake(T,grain(T))}
export function horizon(T,scene,track){
 const noise=grain(T);
 const group=new T.Group();
 group.name='Queenstown • horizon';
 group.add(mountains(T,noise),lake(T,noise),yachts(T));
 scene.add(group);
 return group;
}
