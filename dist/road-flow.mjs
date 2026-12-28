import {MathUtils} from './vendor/three.module.js';

// Use this on a MeshStandardMaterial whose road UVs run across (U) and along (V).
// Streaks stay at fixed points on the surface. Speed changes their shape and
// visibility, so the camera's motion alone carries them toward the player.
export function roadFlow(material, {metresPerU = 1, metresPerV = 1} = {}) {
 const amount = {value: 0};
 const baseCompile = material.onBeforeCompile;
 const baseKey = material.customProgramCacheKey();
 const cellScale = {
  value: {x: metresPerU / .34, y: metresPerV / 4.4}
 };
 material.onBeforeCompile = function (shader, renderer) {
  baseCompile.call(this, shader, renderer);
  Object.assign(shader.uniforms, {roadFlowAmount: amount, roadFlowCellScale: cellScale});
  shader.vertexShader = 'uniform vec2 roadFlowCellScale; varying vec2 vRoadFlow;\n'
   + shader.vertexShader.replace('#include <uv_vertex>', `
    #include <uv_vertex>
    vRoadFlow = uv * roadFlowCellScale;`);
  shader.fragmentShader = `
   uniform float roadFlowAmount;
   varying vec2 vRoadFlow;
   vec3 roadFlowSeed(vec2 cell) {
    vec3 p = fract(cell.xyx * vec3(.1031, .1030, .0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yzz) * p.zyx);
   }
  ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
   if (roadFlowAmount > 0.) {
    float nearRoad = 1. - smoothstep(6., 38., length(vViewPosition));
    vec2 footprint = fwidth(vRoadFlow);
    if (nearRoad > 0.) {
     float column = floor(vRoadFlow.x);
     // Stagger adjacent strips so there is no row spanning the width of the road.
     float along = vRoadFlow.y + column * .618034;
     vec3 seed = roadFlowSeed(vec2(column, floor(along)));
     vec2 offset = abs(vec2(fract(vRoadFlow.x) - mix(.28, .72, seed.x),
                            fract(along) - mix(.37, .63, seed.y)));
     float halfWidth = mix(.085, .25, seed.y);
     float halfLength = mix(.045, mix(.16, .36, seed.x), roadFlowAmount);
     float across = 1. - smoothstep(halfWidth * .35, halfWidth + footprint.x, offset.x);
     float taper = 1. - smoothstep(halfLength * .16, halfLength + footprint.y, offset.y);
     float resolved = 1. - smoothstep(.14, .55, max(footprint.x, footprint.y));
     float streak = across * taper * resolved * mix(.30, 1., seed.z);
     float glint = streak * nearRoad * roadFlowAmount;
     outgoingLight = mix(outgoingLight, outgoingLight * .91 + vec3(.057, .067, .082), glint);
    }
   }
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey = () => baseKey + ' road-flow';
 material.needsUpdate = true;

 function clear() {
  amount.value = 0;
 }
 function step(dt, forwardSpeed) {
  const start = 60 / 3.6;
  if (!(forwardSpeed > start)) {
   clear();
   return;
  }
  const target = MathUtils.smoothstep(forwardSpeed, start, 200 / 3.6);
  // Fade out as the threshold approaches even when braking faster than the filter.
  const cap = MathUtils.smoothstep(forwardSpeed, start, 85 / 3.6);
  amount.value = Math.min(MathUtils.damp(amount.value, target, 9, dt), cap);
 }
 return {clear, step};
}
