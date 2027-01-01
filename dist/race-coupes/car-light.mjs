// Cars take their light from the place they race in. The course is drawn once into a small cube from a car's
// height: sky, sun side, trees and road. That picture lights the shaded sides of every car and is mirrored in
// the lacquer and the glass. The background, the exposure and the lights of the course stay as they were.
import * as T from '../vendor/three.module.js';
import {trackFrame} from '../race-core.mjs?v=marina-cups-1';
import {addClearcoat} from './clearcoat.mjs?v=english-1';

const CUBE=128;
// Where the course is seen from, as a share of the lap, and how strongly the surroundings light the shaded
// sides. The night sky is cold, so that the orange street lamps stand out against it. The third number is how
// high the trees, hills or walls beside the road stand in the mirror of the paint; the city at night needs none.
// The last one lifts the paint where dark stands or trees shut out much of the sky.
const VIEWS={tour:[.5,1.15,.22,1.2],rhythm:[.8,1.15,.14,1.12],circuit:[.5,1.25,.20,2.1],braking:[.5,.5,.08,.92],park:[.5,1.1,.20,1.13],marina:[.5,1,.16,1],night:[.02,[.62,.74,.98],0,1]};
export const lightView=(course,night)=>VIEWS[course==='marina'&&night?'night':course]??VIEWS.tour;

// A car darkens the road it stands on and throws a shadow away from the sun. One quad draws both.
export function shadowMaterial(sunDirection,sunShade){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    uniforms:{sunDirection,sunShade},
    vertexShader:`
      uniform vec3 sunDirection;
      varying vec2 at,thrown;
      void main(){
        at=position.xz;
        // The sun in the car's own directions, so the shadow turns correctly on every heading and slope.
        vec3 sun=vec3(dot(modelMatrix[0].xyz,sunDirection),dot(modelMatrix[1].xyz,sunDirection),dot(modelMatrix[2].xyz,sunDirection));
        // Return to model space after accounting for the body's projection height.
        vec3 scale=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
        sun/=scale;
        thrown=-sun.xz/max(sun.y,.12);
        thrown*=min(1.,2.6/max(length(thrown),.01));
        thrown*=scale.y/scale.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float sunShade;
      varying vec2 at,thrown;
      float block(vec2 p,vec2 size,float soft){
        vec2 d=abs(p)-size+.3;
        return 1.-smoothstep(-soft,soft,length(max(d,0.))+min(max(d.x,d.y),0.)-.3);
      }
      void main(){
        float contact=.93*block(at,vec2(.93,2.05),.24)+.30*block(at,vec2(1.05,2.2),.62);
        float shade=0.;
        for(int i=1;i<4;i++){
          float t=float(i)/3.;
          shade=max(shade,block(at-thrown*.72*t,vec2(.92,2.05),.08+.12*t));
          shade=max(shade,block(at-thrown*(.72+.40*t)-vec2(0.,-.25),vec2(.60,.95),.16));
        }
        float cover=1.-(1.-min(contact,.96))*(1.-shade*sunShade);
        if(cover<.004)discard;
        gl_FragColor=vec4(.004,.006,.012,cover);
      }`,
  });
}

// Window glass is dark straight on and mirrors the surroundings at a shallow angle.
export function mirrorGlass(material,roadside){
  const {onBeforeCompile}=material,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    onBeforeCompile.call(this,shader,renderer);
    addClearcoat(shader,roadside);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec4 seen=mirrored(normal,eye,mirrorBlur(normal),1.9);
      float mirror=.06+.70*pow(1.-clamp(dot(normal,eye),0.,1.),3.),day=step(.0001,roadside);
      // The sky is brightest just above the trees and deepens towards the top.
      float high=inverseTransformDirection(reflect(-eye,normal),viewMatrix).y;
      seen.rgb=mix(seen.rgb,vec3(brightness(seen.rgb))*vec3(.90,1.,1.10),.72*day)*mix(1.,mix(8.,2.6,smoothstep(.1,.95,high))*mix(.16,1.,smoothstep(.2,.9,seen.w)),day);
      // Under a white sky the pane would turn to milk, so bright reflections are held back.
      seen.rgb/=1.+.45*brightness(seen.rgb)*day;
      outgoingLight=mix(outgoingLight,vec3(brightness(outgoingLight))*.55,.8*day);
      vec4 pane=vec4(seen.rgb*mirror+sunGlint(normal,eye,mirror),mirror);
      float whole=pane.a+diffuseColor.a*(1.-pane.a);
      outgoingLight=(outgoingLight*diffuseColor.a*(1.-pane.a)+pane.rgb)/max(whole,.001);
      diffuseColor.a=whole;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>key+'|mirror';
}

// Six square views from one spot, drawn on the canvas with the very programs the race uses and copied into one
// picture. Drawing them into an off-screen target would make every course material compile a second time.
const FACES=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(f=>{
  const forward=new T.Vector3(...f),up=f[1]?new T.Vector3(0,0,1):new T.Vector3(0,1,0);
  return {forward,up,right:new T.Vector3().crossVectors(forward,up)};
});
export function surroundings(renderer,scene){
  const picture=new T.FramebufferTexture(CUBE*3,CUBE*2);
  // The canvas has no alpha channel, and a copy may not ask for more channels than its source holds.
  picture.format=T.RGBFormat;picture.internalFormat='RGB8';picture.minFilter=picture.magFilter=T.LinearFilter;
  const camera=new T.PerspectiveCamera(90,1,.2,700),view=new T.Vector4(),scissor=new T.Vector4();
  const room=new T.Scene(),box=new T.Mesh(new T.BoxGeometry(10,10,10),new T.ShaderMaterial({
    side:T.BackSide,depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{picture:{value:picture},forward:{value:FACES.map(f=>f.forward)},up:{value:FACES.map(f=>f.up)},right:{value:FACES.map(f=>f.right)}},
    vertexShader:'varying vec3 way;void main(){way=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      uniform sampler2D picture;
      uniform vec3 forward[6],up[6],right[6];
      varying vec3 way;
      void main(){
        vec3 colour=vec3(0.);
        for(int i=0;i<6;i++){
          float depth=dot(way,forward[i]);
          vec2 at=vec2(dot(way,right[i]),dot(way,up[i]))/max(depth,.0001);
          if(depth<=0.||max(abs(at.x),abs(at.y))>1.001)continue;
          at=clamp(at*.5+.5,.5/${CUBE}.,1.-.5/${CUBE}.);
          vec2 tile=vec2(mod(float(i),3.),floor(float(i)/3.));
          colour=texture2D(picture,(tile+at)/vec2(3.,2.)).rgb;
        }
        // Undo the screen's own curve, then give the sky, the lamps and the windows some of their real power back.
        colour=pow(colour,vec3(1.8))*1.4;
        gl_FragColor=vec4(colour*(1.+1.2*dot(colour,vec3(.2126,.7152,.0722))),1.);
      }`,
  }));
  room.add(box);
  return {room,camera,
    // One of the six views. Each is copied at once, because the canvas does not keep its picture between frames.
    draw(position,i){
      const {forward,up}=FACES[i],x=i%3*CUBE,y=Math.floor(i/3)*CUBE,ratio=renderer.getPixelRatio(),tested=renderer.getScissorTest();
      renderer.getViewport(view);renderer.getScissor(scissor);
      const at=[x/ratio,y/ratio,CUBE/ratio,CUBE/ratio];
      renderer.setViewport(...at);renderer.setScissor(...at);renderer.setScissorTest(true);
      camera.position.copy(position);camera.up.copy(up);camera.lookAt(position.clone().add(forward));
      renderer.render(scene,camera);
      renderer.initTexture(picture);
      const gl=renderer.getContext();
      renderer.state.activeTexture(gl.TEXTURE0);
      renderer.state.bindTexture(gl.TEXTURE_2D,renderer.properties.get(picture).__webglTexture);
      gl.copyTexSubImage2D(gl.TEXTURE_2D,0,x,y,x,y,CUBE,CUBE);
      renderer.state.unbindTexture();
      renderer.setScissorTest(tested);renderer.setViewport(view);renderer.setScissor(scissor);
    }};
}
// A pause until the page has nothing better to do.
const spare=wait=>new Promise(done=>setTimeout(()=>typeof requestIdleCallback==='function'?requestIdleCallback(done,{timeout:1500}):done(),wait));

export function createCourseLight({renderer,scene,track,course,groundHeight=()=>0,lamps=[],night=()=>false}){
  const around=surroundings(renderer,scene),fitted=new Set(),own=new Map();
  const sun=[];scene.traverse(o=>{if(o.isDirectionalLight)sun.push(o);});
  const sunDirection={value:new T.Vector3(0,1,0)},sunShade={value:0},ground=new T.PlaneGeometry(9,11).rotateX(-Math.PI/2);
  const shade=shadowMaterial(sunDirection,sunShade);
  let target,dark=false,views=0,turn=0,early=false;const fill={value:new T.Vector3(),roadside:{value:0},paint:{value:1}};
  function look(){
    const [share]=lightView(course,!!night()),f=trackFrame(track,track.length*share);
    around.draw(new T.Vector3(f.x,groundHeight(f.x,f.z)+.85,f.z),views++);
  }
  // Takes whatever views are still missing and lights the cars with them.
  // Cars must not appear in their own reflections, so those already on the road are hidden meanwhile.
  function refresh(hide=[]){
    turn++;dark=!!night();
    const [,strength,roadside,paint]=lightView(course,dark),shown=hide.map(o=>o.visible);
    hide.forEach(o=>{o.visible=false;});
    const old=target,pmrem=new T.PMREMGenerator(renderer);
    try{
      // Ask for all programs of the course at once. Drawing right away would wait for them one by one.
      if(!views)renderer.compile(scene,around.camera);
      while(views<FACES.length)look();
    }finally{hide.forEach((o,i)=>{o.visible=shown[i];});}
    target=pmrem.fromScene(around.room,0,.1,30,{size:CUBE});
    pmrem.dispose();
    fill.roadside.value=roadside;fill.paint.value=paint;
    fill.value.set(...[strength].flat().length>1?strength:[strength,strength,strength]);
    for(const material of fitted)material.envMap=target.texture;
    old?.dispose();
    const main=sun[0];
    if(main){
      sunDirection.value.copy(main.position).sub(main.target.position).normalize();
      sunShade.value=.66*Math.min(1,main.intensity/2);
    }
  }
  function light(material){
    if(fitted.has(material))return material;
    fitted.add(material);material.envMap=target.texture;
    if(material.name==='Glass')mirrorGlass(material,fill.roadside);
    material.addEventListener('dispose',()=>fitted.delete(material));
    return material;
  }
  return {fill,
    pauseWarm(){
      if(!target){turn++;views=0;}
    },
    // While the player looks around the garage, the course gets ready in small steps between the frames: its
    // programs, its pictures, then one view at a time. A race that starts sooner does only what is still missing.
    async warm(){
      if(target||views)return;
      early=true;
      const mine=++turn,ready=async wait=>{await spare(wait);return mine===turn;};
      if(!await ready(500))return;
      const meshes=new Map(),pictures=new Set();
      const add=value=>{if(value?.isTexture&&value.image&&!value.isRenderTargetTexture&&!value.isFramebufferTexture)pictures.add(value);};
      scene.traverseVisible(o=>{
        for(const material of [o.material??[]].flat()){
          if(!meshes.has(material))meshes.set(material,o);
          Object.values(material).forEach(add);
          for(const uniform of Object.values(material.uniforms??{}))add(uniform?.value);
        }
      });
      const small=[...meshes.values(),around.room.children[0]].map(mesh=>()=>{renderer.compile(mesh,around.camera,mesh.parent===around.room?around.room:scene);});
      for(let at=0;at<small.length;){
        const start=performance.now();
        while(at<small.length&&performance.now()-start<6)small[at++]();
        if(!await ready(20))return;
      }
      await renderer.compileAsync(scene,around.camera);
      for(const picture of pictures){
        try{await picture.image.decode?.();}catch{}
        if(!await ready(20))return;
        renderer.initTexture(picture);
      }
      while(await ready(40)){
        if(views===FACES.length){refresh();return;}
        look();
      }
    },
    // The weather changed, so every view has to be taken again.
    renew(hide=[]){
      const used=target||views||early;views=0;turn++;
      if(target&&hide.length)refresh(hide);
      else if(used){target?.dispose();target=undefined;this.warm();}
    },
    // At night the street lamps pass over each car. Two pairs are always in reach, so none ever pops in.
    follow(visuals,racers){
      if(!lamps.length)return;
      visuals.forEach((visual,n)=>{
        const spots=visual.coupe.lampSpots,{s}=racers[n];
        let used=0;
        if(dark)for(const lamp of lamps){
          const away=Math.abs(lamp.s-s),gap=Math.min(away,track.length-away);
          if(lamp.s>=0&&gap<32&&used<spots.length)spots[used++].set(lamp.x,lamp.y,lamp.z,1-T.MathUtils.smoothstep(gap,3,32));
        }
        while(used<spots.length)spots[used++].w=0;
      });
    },
    // The garage has lamps of its own, so the view waits for the first car on the road and the garage opens sooner.
    // Materials made for one car are lit directly. Those shared with the garage get a copy for the race.
    dress(root,made){
      if(!target)refresh();
      root.traverse(mesh=>{
        const source=mesh.material;
        if(!source?.isMeshStandardMaterial)return;
        if(made.includes(source)){light(source);return;}
        if(!own.has(source))own.set(source,light(source.clone()));
        mesh.material=own.get(source);
      });
    },
    shadow(){
      const mesh=new T.Mesh(ground,shade);
      mesh.rotation.order='YXZ';mesh.renderOrder=1;
      return mesh;
    }};
}
