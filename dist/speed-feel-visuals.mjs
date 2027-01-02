import * as T from './vendor/three.module.js';
import {EDGE_WIDTH, LEVELS, roadsideStations} from './speed-feel-effects.mjs?v=marina-cups-1';

// The small front and rear lenses share the instance draw with the housing.
function reflector(){
  const g=new T.BoxGeometry(.17,1,.22);
  const pos=Array.from(g.attributes.position.array),idx=Array.from(g.index.array);
  const tones=pos.map(()=>.045);
  for(const sign of [-1,1]){
    const k=pos.length/3;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pos.push(x*sign*.064,y*.38,.118*sign);
      tones.push(1.18,1.18,1.18);
    }
    idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  mesh.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  mesh.setIndex(idx);
  return mesh;
}

export function createRoadsideMarkers(scene, track, groundHeight) {
  const {gap, stations} = roadsideStations(track);
  // The flat circuits, the hilly ring and the Marina race ribbon are ~16.4 m wide.
  // On Songdo, mount the speed cues in the steel beam rather than in the drain.
  const rail = track.city === 'songdo';
  const edge = rail ? 8.54 : 8.18;
  const marker = new T.InstancedMesh(
    rail ? reflector() : new T.BoxGeometry(.25, 1, .48),
    new T.MeshBasicMaterial({color: '#ffffff', vertexColors:rail}),
    stations.length * 2,
  );
  marker.name = 'speed-feel-roadside-markers';
  marker.visible = false;
  marker.count = 0;
  scene.add(marker);

  const pose = new T.Object3D();
  const amber = new T.Color('#ffc37c'), ivory = new T.Color('#e4f8e1');
  function setLevel(level) {
    marker.visible = level > 0;
    marker.count = 0;
    if (!level) return;
    const height = LEVELS[level].postHeight, skip = level === 1 ? 2 : 1;
    const stride = Math.ceil(stations.length / skip);
    for (let i = 0; i < stride; i++) {
      const f = stations[i * skip];
      for (const sign of [-1, 1]) {
        const x = f.x + sign * edge * f.rx, z = f.z + sign * edge * f.rz;
        pose.position.set(x, groundHeight(x, z) + (rail ? .64 : height / 2 + .04), z);
        pose.rotation.y = Math.atan2(f.tx, f.tz);
        pose.scale.y = rail ? .132 + height*.19 : height;
        pose.updateMatrix();
        marker.setMatrixAt(marker.count, pose.matrix);
        marker.setColorAt(marker.count++, i % 3 === 0 ? amber : ivory);
      }
    }
    marker.instanceMatrix.needsUpdate = true;
    marker.instanceColor.needsUpdate = true;
    marker.computeBoundingSphere();
  }
  return {marker, setLevel, spacing: level => gap * (level === 1 ? 2 : 1), gap};
}

export function createEdgeStreaks(document) {
  const edges = [0, 1].map(side => {
    const canvas = document.createElement('canvas');
    canvas.className = 'speed-feel-streaks';
    canvas.dataset.side = side;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    canvas.style.width = (EDGE_WIDTH * 100) + '%';
    document.body.append(canvas);
    return {canvas, ctx: canvas.getContext('2d'), side};
  });

  function draw({lines, edgeStrength}, time, visible) {
    const show = visible && edgeStrength > .005 && lines > 0;
    for (const {canvas, ctx, side} of edges) {
      canvas.hidden = !show;
      if (!show) continue;
      const w = Math.ceil(document.documentElement.clientWidth * EDGE_WIDTH);
      const h = document.documentElement.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      if (side) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(224, 246, 255,' + edgeStrength + ')';
      ctx.beginPath();
      for (let i = 0; i < lines; i++) {
        const phase = (i * .618 + time * (.85 + i % 3 * .16) + side * .21) % 1;
        const ray = (i + .5) / lines;
        const x = w * (1 - phase);
        const y = h * (.47 + (ray - .39) * (.4 + phase * .68));
        const tail = 5 + 28 * phase;
        ctx.moveTo(x, y);
        ctx.lineTo(x - tail, y + (ray - .39) * tail * 1.05);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  return {draw, bounds: () => edges.map(({canvas}) => canvas.getBoundingClientRect().toJSON())};
}
