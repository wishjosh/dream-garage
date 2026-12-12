import * as T from './vendor/three.module.js';

// Left and right mirrors for the bonnet view. The race scene is drawn again, small,
// from each door mirror; only the picture is flipped, never the camera, so faces and
// shadows stay correct. At most one mirror is refreshed per frame.
export const MIRRORS = Object.freeze({
  sides: ['left', 'right'],
  outward: 1.02, forward: .34, above: .1,
  yaw: .23, fov: 25, near: .25, reach: 240,
  hz: 12, slowHz: 6, slowFrameMs: 34, slowFrames: 90
});

// racer.heading turns towards +x at 0, which is the driver's left.
export function mirrorPose(racer, side, mount = {}) {
  const sign = side === 'left' ? 1 : -1;
  const sin = Math.sin(racer.heading), cos = Math.cos(racer.heading);
  const grade = -(racer.terrainPitch || 0);
  const yaw = racer.heading - sign * MIRRORS.yaw;
  return {
    position: [
      racer.x + sin * MIRRORS.forward + cos * sign * MIRRORS.outward,
      (racer.y || 0) + (mount.height || 1) + MIRRORS.above + MIRRORS.forward * Math.sin(grade),
      racer.z + cos * MIRRORS.forward - sin * sign * MIRRORS.outward
    ],
    direction: [-Math.sin(yaw), -Math.tan(grade) - .035, -Math.cos(yaw)]
  };
}

// Which mirrors to redraw now: both when they first appear, then the one waiting longest.
export function createMirrorClock() {
  const drawn = {left: -Infinity, right: -Infinity};
  let showing = false, slow = 0, hz = MIRRORS.hz;
  return {
    get hz() { return hz; },
    restart() { showing = false; },
    due({show, paused = false, now, frameMs = 16}) {
      if (!show) { showing = false; return []; }
      if (!showing) {
        showing = true;
        drawn.left = now; drawn.right = now - 500 / hz;
        return [...MIRRORS.sides];
      }
      if (paused) return [];
      slow = frameMs > MIRRORS.slowFrameMs ? slow + 1 : Math.max(0, slow - 1);
      if (slow >= MIRRORS.slowFrames) hz = MIRRORS.slowHz;
      const side = drawn.left <= drawn.right ? 'left' : 'right';
      if (now - drawn[side] < 1000 / hz) return [];
      drawn[side] = now;
      return [side];
    }
  };
}

const glass = () => new T.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  uniforms: {view: {value: null}, size: {value: new T.Vector2(1, 1)}, radius: {value: 9}},
  vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  // The picture already holds finished screen colours, so it is copied as it is.
  fragmentShader: `
    uniform sampler2D view; uniform vec2 size; uniform float radius; varying vec2 at;
    void main(){
      vec2 p=abs(at-.5)*size-(size*.5-radius);
      float edge=length(max(p,0.))+min(max(p.x,p.y),0.)-radius;
      vec3 color=texture2D(view,vec2(1.-at.x,at.y)).rgb;
      color=mix(color,vec3(.055,.075,.1),smoothstep(-2.6,-1.6,edge));
      gl_FragColor=vec4(color,1.-smoothstep(-.8,.2,edge));
    }`
});

// frames: {left, right} page elements whose boxes say where each mirror goes.
export function createHoodMirrors({renderer, scene, frames}) {
  const clock = createMirrorClock();
  const flat = new T.Scene(), screen = new T.OrthographicCamera(0, 1, 0, -1, -1, 1);
  const plane = new T.PlaneGeometry(1, 1), rear = new T.PerspectiveCamera(MIRRORS.fov, 2, MIRRORS.near, MIRRORS.reach);
  const mirrors = Object.fromEntries(MIRRORS.sides.map(side => {
    const target = new T.WebGLRenderTarget(2, 2, {samples: 4, generateMipmaps: false, stencilBuffer: false});
    // Draw with the same tone mapping, colours and compiled shaders as the main view.
    target.isXRRenderTarget = true;
    target.texture.colorSpace = T.SRGBColorSpace;
    // Antialiased samples resolve only into the same storage format.
    target.texture.internalFormat = 'RGBA8';
    const mesh = new T.Mesh(plane, glass());
    mesh.material.uniforms.view.value = target.texture;
    mesh.frustumCulled = false;
    flat.add(mesh);
    return [side, {target, mesh, box: null}];
  }));
  let layoutKey = '', untilCheck = 0, passes = 0, lastCost = null;

  // Returns true when the boxes moved. Rotating a phone can settle its safe margins a
  // moment after the size changes, so the boxes are measured again twice a second.
  function layout() {
    const width = innerWidth, height = innerHeight, density = Math.min(renderer.getPixelRatio(), 2);
    const size = [width, height, density].join();
    if (layoutKey.startsWith(size + '|') && --untilCheck > 0) return false;
    untilCheck = 30;
    const boxes = MIRRORS.sides.map(side => frames[side].getBoundingClientRect());
    if (boxes.some(box => !box.width)) { layoutKey = ''; return false; }
    const key = size + '|' + boxes.map(box => [box.x, box.y, box.width, box.height].join()).join('|');
    if (key === layoutKey) return false;
    screen.right = width; screen.bottom = -height; screen.updateProjectionMatrix();
    MIRRORS.sides.forEach((side, i) => {
      const mirror = mirrors[side], box = mirror.box = boxes[i];
      mirror.mesh.position.set(box.x + box.width / 2, -(box.y + box.height / 2), 0);
      mirror.mesh.scale.set(box.width, box.height, 1);
      mirror.mesh.material.uniforms.size.value.set(box.width, box.height);
      mirror.target.setSize(Math.round(box.width * density), Math.round(box.height * density));
    });
    layoutKey = key;
    return true;
  }
  function draw(side, racer, mount, hide) {
    const {target, box} = mirrors[side], pose = mirrorPose(racer, side, mount);
    rear.aspect = box.width / box.height;
    rear.updateProjectionMatrix();
    rear.position.fromArray(pose.position);
    rear.lookAt(pose.position[0] + pose.direction[0], pose.position[1] + pose.direction[1], pose.position[2] + pose.direction[2]);
    const shown = hide.map(object => object.visible), shadows = renderer.shadowMap.autoUpdate;
    try {
      hide.forEach(object => { object.visible = false; });
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, rear);
      passes++;
      lastCost = {calls: renderer.info.render.calls, triangles: renderer.info.render.triangles};
    } finally {
      hide.forEach((object, i) => { object.visible = shown[i]; });
      renderer.shadowMap.autoUpdate = shadows;
      renderer.setRenderTarget(null);
    }
  }
  return {
    // Call before the main view is drawn.
    refresh({show, paused, racer, mount, hide = [], now, frameMs}) {
      for (const side of MIRRORS.sides) frames[side].parentElement.hidden = !show;
      if (show && layout()) clock.restart();
      for (const side of clock.due({show: show && !!layoutKey, paused, now, frameMs})) draw(side, racer, mount, hide);
    },
    // Call after the main view is drawn.
    paint(show) {
      if (!show || !layoutKey) return;
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(flat, screen);
      renderer.autoClear = clear;
    },
    stats: () => ({passes, hz: clock.hz, cost: lastCost, boxes: MIRRORS.sides.map(side => mirrors[side].box?.toJSON?.() || null)})
  };
}
