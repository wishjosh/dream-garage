// The clear lacquer over the paint mirrors the surroundings: a little when seen straight on, a lot at a
// shallow angle. It adds no light of its own, so a car in the shade stays in the shade.
export function addClearcoat(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_pars_fragment>',`
    #include <clipping_planes_pars_fragment>
    // The mirrored light, and in w how much of what lies underneath it replaces.
    vec4 coatOnly(vec3 n,vec3 eye){
      float mirror=.045+.62*pow(1.-clamp(dot(n,eye),0.,1.),4.);
      vec3 seen=vec3(0.);
      #ifdef USE_ENVMAP
        seen=min(getIBLRadiance(eye,n,clamp(.04+length(fwidth(n))*.5,.04,.5)),vec3(3.));
      #endif
      seen*=mirror;
      #if NUM_DIR_LIGHTS>0
        float glint=max(0.,dot(reflect(-eye,n),directionalLights[0].direction));
        seen+=directionalLights[0].color*(pow(glint,700.)*2.2+pow(glint,60.)*.05)*(.4+mirror);
      #endif
      return vec4(seen,mirror);
    }
    // Metal flakes under the lacquer send most of the sky back in the colour of the paint, so a blue sky
    // brightens an orange car instead of bleaching it.
    vec3 coat(vec4 top,vec3 body,vec3 pigment,vec3 gloss){
      vec3 hue=pigment/max(max(pigment.r,max(pigment.g,pigment.b)),.12);
      return body*(1.-top.a)+(gloss/(1.+gloss*3.)*.22+top.rgb)*mix(vec3(1.),hue,.68);
    }`);
}
