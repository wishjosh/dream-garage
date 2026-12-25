// The clear lacquer over the paint mirrors the surroundings: a little when seen straight on, a lot at a
// shallow angle. It adds no light of its own, so a car in the shade stays in the shade.
// `roadside` is how high the trees and walls beside the road stand in that mirror, 0 for none. They keep their
// places in the world, so they run along the car while it drives, although the course is pictured only once.
export function addClearcoat(shader,roadside={value:0}){
  shader.uniforms.roadside=roadside;
  shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_pars_fragment>',`
    #include <clipping_planes_pars_fragment>
    uniform float roadside;
    float brightness(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
    // What a mirror here would show: the picture of the course, and in w how open the view is. Sky is 1,
    // the trees and walls at the roadside 0, and the road below them lies between.
    vec4 mirrored(vec3 n,vec3 eye,float rough,float tall){
      vec4 seen=vec4(0.,0.,0.,1.);
      vec3 way=inverseTransformDirection(reflect(-eye,n),viewMatrix);
      if(roadside>0.){
        vec2 spot=(cameraPosition.xz-(vec4(vViewPosition,0.)*viewMatrix).xz+normalize(way.xz+.0001)*20.)*.26;
        float crowns=.5+.22*(sin(spot.x+1.7*sin(spot.y*.43))+sin(spot.y*1.21+1.3*sin(spot.x*.37)))+.06*sin(spot.x*3.7)*sin(spot.y*3.1);
        float top=roadside*tall*(.45+crowns),soft=.055+rough*.8;
        seen.w=smoothstep(top-soft,top+soft,way.y)+.40*(1.-smoothstep(-.10-soft,-.02+soft,way.y));
        way.y-=roadside*.4*(crowns-.5)*exp(-9.*way.y*way.y);
      }
      #ifdef ENVMAP_TYPE_CUBE_UV
        seen.rgb=min(textureCubeUV(envMap,envMapRotation*normalize(way),rough).rgb*envMapIntensity,vec3(3.));
      #endif
      return seen;
    }
    float mirrorBlur(vec3 n){return clamp(.04+length(fwidth(n))*.5,.04,.5);}
    float mirrorShare(vec3 n,vec3 eye){return .055+.62*pow(1.-clamp(dot(n,eye),0.,1.),3.8);}
    vec3 sunGlint(vec3 n,vec3 eye,float mirror){
      #if NUM_DIR_LIGHTS>0
        float glint=max(0.,dot(reflect(-eye,n),directionalLights[0].direction));
        return directionalLights[0].color*(pow(glint,900.)*3.+pow(glint,60.)*.05)*(.4+mirror);
      #else
        return vec3(0.);
      #endif
    }
    // Metal flakes under the lacquer send most of the sky back in the colour of the paint, so a blue sky
    // brightens an orange car instead of bleaching it.
    vec3 coat(vec4 top,vec3 body,vec3 pigment,vec3 gloss,float tint){
      vec3 hue=pigment/max(max(pigment.r,max(pigment.g,pigment.b)),.12);
      return body*(1.-top.a)+(gloss/(1.+gloss*3.)*.22+top.rgb)*mix(vec3(1.),hue,tint);
    }`);
}
